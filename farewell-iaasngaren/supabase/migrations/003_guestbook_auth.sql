begin;

create table public.guestbook_members (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 100),
  active boolean not null default true,
  joined_at timestamptz not null default now()
);

alter table public.guestbook_members enable row level security;
revoke all on public.guestbook_members from public, anon, authenticated;
grant select (id, display_name, active) on public.guestbook_members to authenticated;
create policy own_active_membership on public.guestbook_members
  for select to authenticated using (active and id = (select auth.uid()));

-- A trusted provider, never a role supplied in user metadata.
create function ngaren_private.register_guestbook_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.guestbook_members(id, display_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''), 'Anggota Ngaren'),100))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function ngaren_private.register_guestbook_member() from public, anon, authenticated;

create trigger add_google_guestbook_member after insert on auth.users
  for each row when (new.raw_app_meta_data ->> 'provider' = 'google')
  execute function ngaren_private.register_guestbook_member();

insert into public.guestbook_members(id, display_name)
select id, left(coalesce(nullif(trim(raw_user_meta_data ->> 'full_name'), ''),
  nullif(trim(raw_user_meta_data ->> 'name'), ''), 'Anggota Ngaren'),100)
from auth.users where raw_app_meta_data ->> 'provider' = 'google'
on conflict (id) do nothing;

notify pgrst, 'reload schema';
commit;
