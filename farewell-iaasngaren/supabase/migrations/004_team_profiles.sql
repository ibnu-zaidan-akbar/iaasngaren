begin;
drop trigger if exists add_google_guestbook_member on auth.users;

create table public.team_profiles (
  id uuid primary key default gen_random_uuid(),
  display_name text not null unique check (length(trim(display_name)) between 1 and 100),
  active boolean not null default true
);
alter table public.team_profiles enable row level security;
revoke all on public.team_profiles from public, anon, authenticated, service_role;
grant select on public.team_profiles to service_role;
insert into public.team_profiles(display_name)
select 'Anggota ' || lpad(i::text,2,'0') from generate_series(1,15) i;

create table ngaren_private.team_sessions (
  digest text primary key check (digest ~ '^[0-9a-f]{64}$'),
  profile_id uuid not null references public.team_profiles(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);
create table ngaren_private.team_attempts (
  profile_id uuid primary key references public.team_profiles(id) on delete cascade,
  attempts integer not null,
  until_at timestamptz not null
);
revoke all on ngaren_private.team_sessions, ngaren_private.team_attempts from public, anon, authenticated;

create function ngaren_private.disable_team_sessions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from ngaren_private.team_sessions where profile_id = new.id;
  return new;
end;
$$;
revoke all on function ngaren_private.disable_team_sessions() from public, anon, authenticated;
create trigger revoke_team_sessions after update of active on public.team_profiles
  for each row when (not new.active) execute function ngaren_private.disable_team_sessions();

-- Only the backend may pass a verified code result. Never send the code to SQL.
create function public.team_session(action text, token_hash text, profile uuid default null,
  verified boolean default false, previous_hash text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  member jsonb;
  failures int;
begin
  if action = 'logout' then
    delete from ngaren_private.team_sessions where digest = token_hash;
    return null;
  elsif action = 'read' then
    select jsonb_build_object('id',p.id,'display_name',p.display_name) into member
    from ngaren_private.team_sessions s join public.team_profiles p on s.profile_id=p.id
    where s.digest=token_hash and s.expires_at>now() and p.active;
    return member;
  elsif action <> 'login' or action is null then
    raise exception 'Invalid operation';
  end if;

  select jsonb_build_object('id',id,'display_name',display_name) into member
    from public.team_profiles where id=profile and active for update;
  if not found then return null; end if;
  delete from ngaren_private.team_attempts where until_at <= now();
  select attempts into failures from ngaren_private.team_attempts where profile_id=profile;
  if failures >= 8 then return '{"limited":true}'::jsonb; end if;
  if verified is not true then
    insert into ngaren_private.team_attempts as a values(profile,1,now()+interval '10 minutes')
      on conflict(profile_id) do update set attempts=a.attempts+1;
    return null;
  end if;
  delete from ngaren_private.team_attempts where profile_id=profile;
  delete from ngaren_private.team_sessions where expires_at <= now() or digest=previous_hash;
  insert into ngaren_private.team_sessions(digest,profile_id) values(token_hash,profile);
  return member;
end;
$$;
revoke all on function public.team_session(text,text,uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.team_session(text,text,uuid,boolean,text) to service_role;
notify pgrst, 'reload schema';
commit;
