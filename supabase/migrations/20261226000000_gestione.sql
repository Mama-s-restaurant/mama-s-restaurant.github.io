-- Area Gestione (gestione.html): corrispettivi, fornitori, fatture e scadenze.
-- Nessun dato contabile né email in questo file: il repository è pubblico, i dati stanno solo nel database.

-- Chi entra in Gestione. Essere admin NON basta, e nessuno può aggiungersi dal sito:
-- le righe si scrivono solo con SQL dal pannello Supabase (vedi in fondo).
create table if not exists public.gestione_access (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.gestione_access enable row level security;
revoke all on public.gestione_access from anon, authenticated;

-- Vero solo per chi è nell'elenco; se ha attivato la verifica in due passaggi, serve anche il codice (aal2)
create or replace function public.is_gestione() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.gestione_access g where g.user_id = (select auth.uid()))
     and (coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
          or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status::text = 'verified'))
$$;
-- per la pagina: chi sono e cosa manca per entrare
create or replace function public.gst_me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'listed', exists (select 1 from public.gestione_access g where g.user_id = (select auth.uid())),
    'mfa',    exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status::text = 'verified'),
    'ok',     public.is_gestione())
$$;

-- impostazioni (una riga sola)
create table if not exists public.gst_settings (
  id             int primary key default 1 check (id = 1),
  own_vat        text not null default '',                 -- la nostra P. IVA: riconosce le fatture emesse da noi
  last_backup_at timestamptz
);
insert into public.gst_settings(id) values (1) on conflict do nothing;

-- Corrispettivi: una riga per giorno e locale, importi IVA compresa.
-- 'bar_rest' = bar e ristorante insieme, come nel foglio usato fino al 2026
create table if not exists public.gst_takings (
  day        date not null,
  venue      text not null check (venue in ('rest','river','pool','market','bar_rest')),
  iva4       numeric(10,2) not null default 0,
  iva5       numeric(10,2) not null default 0,
  iva10      numeric(10,2) not null default 0,
  iva22      numeric(10,2) not null default 0,
  invoiced   numeric(10,2) not null default 0,             -- incassi del giorno con fattura al cliente
  closed     boolean not null default false,               -- locale chiuso: il giorno non risulta mancante
  note       text not null default '',
  updated_at timestamptz not null default now(),
  primary key (day, venue)
);

create table if not exists public.gst_suppliers (
  id       bigint generated always as identity primary key,
  name     text not null check (btrim(name) <> ''),
  vat      text unique,                                    -- P. IVA con sigla del paese, o codice fiscale
  category text not null default 'da_definire',
  venue    text check (venue in ('rest','river','pool','market','comune')),  -- proposto per le nuove fatture
  pay_days int check (pay_days between 0 and 365),         -- giorni di pagamento, se la fattura non dice la scadenza
  note     text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.gst_invoices (
  id          bigint generated always as identity primary key,
  supplier_id bigint not null references public.gst_suppliers(id) on delete restrict,
  doc_type    text not null default 'TD01',                -- TD04 = nota di credito (importi negativi)
  number      text not null,
  doc_date    date not null,
  taxable     numeric(12,2) not null default 0,
  tax         numeric(12,2) not null default 0,
  total       numeric(12,2) not null,
  vat_lines   jsonb not null default '[]',                 -- [{rate, nature, taxable, tax}]
  lines       jsonb not null default '[]',                 -- [{text, qty, unit, price, total, rate}]
  venue       text check (venue in ('rest','river','pool','market','comune')),
  category    text not null default 'da_definire',
  note        text not null default '',
  source      text not null default 'xml' check (source in ('xml','manuale')),
  file_name   text,
  xml         text,                                        -- file originale senza allegati
  created_at  timestamptz not null default now(),
  unique (supplier_id, doc_type, number, doc_date)
);
create index if not exists gst_invoices_date on public.gst_invoices(doc_date);

-- scadenze: una o più rate per fattura
create table if not exists public.gst_dues (
  id         bigint generated always as identity primary key,
  invoice_id bigint not null references public.gst_invoices(id) on delete cascade,
  due        date,
  amount     numeric(12,2) not null,
  method     text,                                         -- codice MPxx della fattura elettronica
  iban       text,
  paid_on    date
);
create index if not exists gst_dues_invoice on public.gst_dues(invoice_id);

do $$ declare t text; begin
  foreach t in array array['gst_settings','gst_takings','gst_suppliers','gst_invoices','gst_dues'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists gestione_all on public.%I', t);
    execute format('create policy gestione_all on public.%I for all to authenticated using ((select public.is_gestione())) with check ((select public.is_gestione()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Registra una fattura con fornitore e scadenze, tutto insieme. Se c'è già, non la ripete.
create or replace function public.gst_add_invoice(p jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare s public.gst_suppliers; inv bigint; v_vat text := nullif(btrim(p->'supplier'->>'vat'), ''); v_name text := btrim(p->'supplier'->>'name');
begin
  if not public.is_gestione() then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_vat is not null then select * into s from public.gst_suppliers where vat = v_vat; end if;
  -- fornitore scritto a mano in precedenza, senza P. IVA: si completa
  if s.id is null then
    select * into s from public.gst_suppliers where lower(btrim(name)) = lower(v_name) and (vat is null or v_vat is null) order by id limit 1;
    if s.id is not null and s.vat is null and v_vat is not null then update public.gst_suppliers set vat = v_vat where id = s.id; end if;
  end if;
  if s.id is null then insert into public.gst_suppliers(name, vat) values (v_name, v_vat) returning * into s; end if;

  insert into public.gst_invoices(supplier_id, doc_type, number, doc_date, taxable, tax, total, vat_lines, lines, venue, category, note, source, file_name, xml)
  values (s.id, coalesce(p->>'doc_type', 'TD01'), btrim(p->>'number'), (p->>'doc_date')::date,
          coalesce((p->>'taxable')::numeric, 0), coalesce((p->>'tax')::numeric, 0), (p->>'total')::numeric,
          coalesce(p->'vat_lines', '[]'), coalesce(p->'lines', '[]'),
          coalesce(nullif(p->>'venue', ''), s.venue), coalesce(nullif(p->>'category', ''), s.category),
          coalesce(p->>'note', ''), coalesce(p->>'source', 'xml'), p->>'file_name', p->>'xml')
  on conflict (supplier_id, doc_type, number, doc_date) do nothing returning id into inv;
  if inv is null then return jsonb_build_object('status', 'duplicate'); end if;

  insert into public.gst_dues(invoice_id, due, amount, method, iban, paid_on)
    select inv, coalesce((d->>'due')::date, (p->>'doc_date')::date + s.pay_days), (d->>'amount')::numeric, d->>'method', d->>'iban', (d->>'paid_on')::date
      from jsonb_array_elements(coalesce(p->'dues', '[]')) d;
  return jsonb_build_object('status', 'ok', 'id', inv, 'supplier_id', s.id);
end $$;

revoke execute on function public.is_gestione(), public.gst_me(), public.gst_add_invoice(jsonb) from public, anon;
grant execute on function public.is_gestione(), public.gst_me(), public.gst_add_invoice(jsonb) to authenticated;

-- Per dare accesso a una persona (solo dal pannello Supabase, SQL Editor):
--   insert into public.gestione_access(user_id) select id from auth.users where email = 'EMAIL';
