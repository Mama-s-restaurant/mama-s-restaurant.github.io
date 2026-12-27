-- Gestione, seconda parte: RiBa pagate dalla banca, paghe del mese, voci del mini bilancio.
-- Nessun nome né importo in questo file: il repository è pubblico, i dati stanno solo nel database.
-- Accesso come per il resto della Gestione: solo chi è in gestione_access (public.is_gestione()).

-- RiBa lette dal documento "Disposizioni pagate" della banca
create table if not exists public.gst_riba (
  id         bigint generated always as identity primary key,
  paid_on    date not null,
  due        date,
  effect     text not null,                                -- numero dell'effetto: evita i doppioni
  amount     numeric(12,2) not null check (amount > 0),
  payee      text not null default '',
  cause      text not null default '',
  bank       text not null default '',
  ref        text not null default '',
  skip       boolean not null default false,               -- pagamento senza fattura: non va abbinato
  created_at timestamptz not null default now(),
  unique (effect, paid_on)
);
-- una RiBa può pagare più scadenze
alter table public.gst_dues add column if not exists riba_id bigint references public.gst_riba(id) on delete set null;
create index if not exists gst_dues_riba on public.gst_dues(riba_id);

-- Paghe: totali del mese
create table if not exists public.gst_payroll (
  month         text primary key check (month ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
  gross         numeric(12,2) not null default 0,          -- retribuzioni lorde dei dipendenti
  inps          numeric(12,2) not null default 0,          -- contributi a carico dell'azienda
  bodies        numeric(12,2) not null default 0,          -- enti bilaterali
  tfr           numeric(12,2) not null default 0,
  tfr_est       boolean not null default false,            -- TFR stimato: il documento non lo riporta
  inail         numeric(12,2) not null default 0,          -- si scrive a mano
  tips          numeric(12,2) not null default 0,          -- mance passate in busta, a parte
  amm           numeric(12,2) not null default 0,          -- compensi degli amministratori
  amm_inps      numeric(12,2) not null default 0,
  note          text not null default '',
  has_libro     boolean not null default false,
  has_riepilogo boolean not null default false,
  updated_at    timestamptz not null default now()
);
-- Paghe: una riga per persona. Niente codice fiscale, indirizzo o data di nascita: qui non servono
create table if not exists public.gst_payslips (
  month   text not null references public.gst_payroll(month) on delete cascade,
  code    text not null,
  name    text not null,
  kind    text not null default 'dip' check (kind in ('dip','amm')),
  role    text not null default '',
  level   text not null default '',
  hired   date,
  ended   date,
  hours   numeric(8,2)  not null default 0,
  gross   numeric(12,2) not null default 0,
  extra13 numeric(12,2) not null default 0,
  extra14 numeric(12,2) not null default 0,
  tips    numeric(12,2) not null default 0,
  tfr     numeric(12,2) not null default 0,
  net     numeric(12,2) not null default 0,
  primary key (month, code)
);
-- Mini bilancio: importi scritti a mano, che si sommano a quelli calcolati
create table if not exists public.gst_entries (
  month  text not null check (month ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
  item   text not null,
  amount numeric(12,2) not null,
  primary key (month, item)
);

do $$ declare t text; begin
  foreach t in array array['gst_riba','gst_payroll','gst_payslips','gst_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists gestione_all on public.%I', t);
    execute format('create policy gestione_all on public.%I for all to authenticated using ((select public.is_gestione())) with check ((select public.is_gestione()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- se una scadenza torna da pagare, si stacca dalla sua RiBa
create or replace function public.gst_dues_unlink() returns trigger
language plpgsql set search_path = '' as $$ begin new.riba_id := null; return new; end $$;
drop trigger if exists gst_dues_unlink on public.gst_dues;
create trigger gst_dues_unlink before update on public.gst_dues for each row when (new.paid_on is null and new.riba_id is not null) execute function public.gst_dues_unlink();

-- Conferma gli abbinamenti: [{ riba, dues: [id, …] }]. O tutti o nessuno.
create or replace function public.gst_riba_confirm(p jsonb) returns int
language plpgsql security invoker set search_path = '' as $$
declare x jsonb; r public.gst_riba; ids bigint[]; n int; done int := 0;
begin
  if not public.is_gestione() then raise exception 'forbidden' using errcode = '42501'; end if;
  for x in select * from jsonb_array_elements(p) loop
    select * into r from public.gst_riba where id = (x->>'riba')::bigint for update;
    if r.id is null then raise exception 'RiBa non trovata'; end if;
    if exists (select 1 from public.gst_dues where riba_id = r.id) then raise exception 'Questa RiBa è già abbinata: aggiorna la pagina'; end if;
    select array_agg(distinct v::bigint) into ids from jsonb_array_elements_text(x->'dues') v;
    if ids is null then raise exception 'Nessuna fattura scelta'; end if;
    update public.gst_dues set paid_on = r.paid_on, riba_id = r.id where id = any(ids) and riba_id is null;
    get diagnostics n = row_count;
    if n <> cardinality(ids) then raise exception 'Una fattura è già abbinata a un''altra RiBa: aggiorna la pagina'; end if;
    update public.gst_riba set skip = false where id = r.id;
    done := done + 1;
  end loop;
  return done;
end $$;

-- Annulla l'abbinamento: le fatture tornano da pagare
create or replace function public.gst_riba_undo(p_id bigint) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_gestione() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.gst_dues set paid_on = null, riba_id = null where riba_id = p_id;
  update public.gst_riba set skip = false where id = p_id;
end $$;

-- Salva un mese di paghe; con le schede dei dipendenti sostituisce quelle che c'erano
create or replace function public.gst_save_payroll(p jsonb, p_slips jsonb default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare m public.gst_payroll;
begin
  if not public.is_gestione() then raise exception 'forbidden' using errcode = '42501'; end if;
  m := jsonb_populate_record(null::public.gst_payroll, p || jsonb_build_object('updated_at', now()));
  insert into public.gst_payroll select m.* on conflict (month) do update set
    gross = excluded.gross, inps = excluded.inps, bodies = excluded.bodies, tfr = excluded.tfr, tfr_est = excluded.tfr_est, inail = excluded.inail, tips = excluded.tips,
    amm = excluded.amm, amm_inps = excluded.amm_inps, note = excluded.note, has_libro = excluded.has_libro, has_riepilogo = excluded.has_riepilogo, updated_at = excluded.updated_at;
  if p_slips is not null then
    delete from public.gst_payslips where month = m.month;
    insert into public.gst_payslips select s.* from jsonb_array_elements(p_slips) e, jsonb_populate_record(null::public.gst_payslips, e || jsonb_build_object('month', m.month)) s;
  end if;
end $$;

revoke execute on function public.gst_riba_confirm(jsonb), public.gst_riba_undo(bigint), public.gst_save_payroll(jsonb, jsonb), public.gst_dues_unlink() from public, anon;
grant execute on function public.gst_riba_confirm(jsonb), public.gst_riba_undo(bigint), public.gst_save_payroll(jsonb, jsonb) to authenticated;
