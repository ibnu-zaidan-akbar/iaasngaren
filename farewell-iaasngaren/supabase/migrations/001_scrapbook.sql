begin;
create table public.scrapbook_slots (
  id text primary key,
  page smallint not null check (page between 1 and 14),
  position smallint not null,
  month_name text not null,
  side text not null,
  preview_id text check (preview_id ~ '^ngaren/previews/[A-Za-z0-9_-]{1,120}$'),
  caption text check (length(caption) <= 160),
  unique (page, position),
  check (id = page::text || '-' || position::text),
  check (position between 1 and (array[2,5,3,6,6,4,4,6,4,4,5,5,4,6])[page])
);

insert into public.scrapbook_slots (id,page,position,month_name,side)
select p || '-' || n,p,n,
  (array['Maret','April','Mei','Juni','Juli','Agustus','September'])[(p+1)/2],
  case when p%2=1 then 'kiri' else 'kanan' end
from unnest(array[2,5,3,6,6,4,4,6,4,4,5,5,4,6]) with ordinality as layout(total,p)
cross join lateral generate_series(1,total) as slots(n);

alter table public.scrapbook_slots enable row level security;
revoke all on public.scrapbook_slots from public, anon, authenticated;
grant select on public.scrapbook_slots to anon, authenticated;
create policy read_scrapbook on public.scrapbook_slots for select to anon, authenticated using (true);

-- A separate mapping follows the preview when two slots are swapped.
create schema if not exists ngaren_private;
revoke all on schema ngaren_private from public, anon, authenticated;
create table ngaren_private.originals (
  preview_id text primary key,
  original_id text unique not null
);
alter table ngaren_private.originals enable row level security;
revoke all on ngaren_private.originals from public, anon, authenticated;
commit;
