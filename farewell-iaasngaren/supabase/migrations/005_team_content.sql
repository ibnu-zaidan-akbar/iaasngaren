begin;
create table ngaren_private.team_posts (
  owner_id uuid references public.team_profiles(id) on delete restrict,
  kind text check (kind in ('text','video')),
  published boolean not null default true,
  message text,
  video_id uuid unique,
  bytes integer,
  duration numeric,
  updated_at timestamptz not null default now(),
  primary key(owner_id,kind),
  check (case when kind='text' then
    message is not null and length(message) between 1 and 3000 and message ~ '[^[:space:]]'
    and video_id is null and bytes is null and duration is null
  else
    message is null and video_id is not null and bytes is not null and bytes between 1 and 100000000
    and duration is not null and duration>0 and duration<=120 end)
);
-- A ticket can be consumed exactly once. Unfinished uploads and retired files
-- remain discoverable for cleanup even when Cloudinary is offline.
create table ngaren_private.team_uploads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  created_at timestamptz not null default now(),
  state text not null default 'pending' check (state in ('pending','attached','retired','removed'))
);
revoke all on ngaren_private.team_posts, ngaren_private.team_uploads
  from public, anon, authenticated, service_role;

create function public.team_content(op text, session_digest text default null,
  item text default null, body text default null, visible boolean default null,
  ticket uuid default null, size_bytes integer default null, seconds numeric default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid;
  old_video uuid;
  next_video uuid;
  result jsonb;
begin
  if op is distinct from 'list' then
    select p.id into actor from public.team_profiles p
      join ngaren_private.team_sessions s on p.id=s.profile_id
      where p.active and s.digest=session_digest and s.expires_at>now()
      for update of p;
    if not found then return '{"error":"unauthorized"}'; end if;
  end if;
  if op in ('list','mine') then
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'profileId',p.id,'displayName',p.display_name,'kind',c.kind,
      'published',c.published,'message',c.message,'videoId',c.video_id,
      'bytes',c.bytes,'duration',c.duration,'updatedAt',c.updated_at
    )) order by p.display_name,c.kind),'[]'::jsonb) into result
    from ngaren_private.team_posts c join public.team_profiles p on p.id=c.owner_id
    where p.active and ((op='list' and c.published) or (op='mine' and p.id=actor));
    return jsonb_build_object('items',result);
  elsif op='reserve' then
    if (select count(*) from ngaren_private.team_uploads
        where owner_id=actor and created_at>now()-interval '1 hour')>=6 then
      return '{"error":"try_later"}';
    end if;
    insert into ngaren_private.team_uploads(owner_id) values(actor) returning id into next_video;
    return jsonb_build_object('ticket',next_video);
  elsif op in ('verify','finish') then
    perform 1 from ngaren_private.team_uploads where id=ticket and owner_id=actor
      and state='pending' and created_at>now()-interval '1 hour' for update;
    if not found then return '{"error":"invalid_ticket"}'; end if;
    if op='verify' then return '{"ok":true}'; end if;
    update ngaren_private.team_uploads set state='attached' where id=ticket;
    select video_id into old_video from ngaren_private.team_posts where owner_id=actor and kind='video';
    insert into ngaren_private.team_posts(owner_id,kind,published,video_id,bytes,duration)
      values(actor,'video',coalesce(visible,true),ticket,size_bytes,seconds)
      on conflict(owner_id,kind) do update set published=excluded.published,video_id=ticket,
        bytes=size_bytes,duration=seconds,updated_at=now();
  elsif op='save' then
    insert into ngaren_private.team_posts(owner_id,kind,published,message)
      values(actor,'text',coalesce(visible,true),body)
      on conflict(owner_id,kind) do update set published=excluded.published,message=body,updated_at=now();
  elsif op='publish' and visible is not null then
    update ngaren_private.team_posts set published=visible,updated_at=now()
      where owner_id=actor and kind=item;
    if not found then return '{"error":"not_found"}'; end if;
  elsif op='delete' then
    delete from ngaren_private.team_posts where owner_id=actor and kind=item returning video_id into old_video;
    if not found then return '{"error":"not_found"}'; end if;
  else
    raise exception 'Invalid operation';
  end if;
  update ngaren_private.team_uploads set state='retired' where id=old_video;
  return jsonb_strip_nulls(jsonb_build_object('ok',true,'retired',old_video));
end;
$$;

create function public.team_cleanup(removed uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  update ngaren_private.team_uploads set state='retired'
    where state='pending' and created_at<now()-interval '2 hours';
  update ngaren_private.team_uploads set state='removed' where state='retired' and id=removed;
  return (select coalesce(jsonb_agg(id),'[]'::jsonb) from ngaren_private.team_uploads where state='retired');
end;
$$;
revoke all on function public.team_content, public.team_cleanup from public,anon,authenticated;
grant execute on function public.team_content, public.team_cleanup to service_role;
notify pgrst, 'reload schema';
commit;
