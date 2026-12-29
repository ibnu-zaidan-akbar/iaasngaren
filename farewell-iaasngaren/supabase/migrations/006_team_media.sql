-- Run once after 005. Edit the two tables in Supabase Table Editor.
begin;
alter table public.team_profiles add column portrait_id text
  check (portrait_id ~ '^(ngaren/portraits/)?[A-Za-z0-9_-]{1,120}$');

create table public.team_gallery (
  id bigint generated always as identity primary key,
  public_id text not null unique
    check (public_id ~ '^(ngaren/(gallery|previews)/)?[A-Za-z0-9_-]{1,120}$'),
  month smallint not null check (month between 3 and 9),
  caption text check (length(caption) <= 160),
  sort_order integer not null default 0,
  visible boolean not null default true
);
alter table public.team_gallery enable row level security;
revoke all on public.team_gallery from public, anon, authenticated, service_role;
revoke insert, update, delete on public.team_profiles from public, anon, authenticated, service_role;

-- One result avoids the PostgREST row cap. Only return public letter portraits.
create function public.team_media() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'portraits', coalesce((
      select jsonb_object_agg(p.id, p.portrait_id)
      from public.team_profiles p
      where p.active and p.portrait_id is not null and exists (
        select 1 from ngaren_private.team_posts t where t.owner_id = p.id and t.published
      )
    ), '{}'::jsonb),
    'gallery', coalesce((
      select jsonb_agg(jsonb_build_object(
        'publicId', g.public_id, 'month', g.month, 'caption', g.caption
      ) order by g.sort_order, g.id)
      from public.team_gallery g where g.visible
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.team_media() from public, anon, authenticated;
grant execute on function public.team_media() to service_role;
notify pgrst, 'reload schema';
commit;
