-- Turni pronti divisi per locale: nella scelta del turno si vedono prima quelli del locale toccato
alter table public.shift_presets add column if not exists area text not null default 'rest'
  check (area in ('rest', 'river', 'market', 'pool', 'cucina'));
update public.shift_presets set area = case
  when label ilike '%river%' then 'river' when label ilike '%market%' then 'market' when label ilike '%pool%' then 'pool'
  when label ilike '%spezzato%' or label ilike 'colazione e cena' then 'cucina' else 'rest' end;
