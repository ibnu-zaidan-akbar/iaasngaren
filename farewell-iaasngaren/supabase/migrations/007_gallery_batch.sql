-- Run once after 006. Only IDs minted here qualify for automatic deletion.
begin;
create table ngaren_private.gallery_uploads (
  public_id text primary key default ('ngaren/gallery/bulk-' || gen_random_uuid()::text),
  fingerprint text not null check (fingerprint ~ '^[a-f0-9]{32}$'),
  state text not null default 'staged' check (state in ('staged','active','retired'))
);
create unique index gallery_live_hash on ngaren_private.gallery_uploads(fingerprint)
  where state <> 'retired';
revoke all on ngaren_private.gallery_uploads from public, anon, authenticated, service_role;

create function public.gallery_batch(op text, batch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  total integer;
  result jsonb;
begin
  if jsonb_typeof(batch) is distinct from 'array' then raise exception 'invalid batch'; end if;
  total := jsonb_array_length(batch);
  if total = 0 then raise exception 'empty batch'; end if;
  lock table ngaren_private.gallery_uploads in share row exclusive mode;
  if op = 'prepare' then
    insert into ngaren_private.gallery_uploads(fingerprint)
      select value from jsonb_array_elements_text(batch)
      on conflict do nothing;
    select jsonb_object_agg(fingerprint,jsonb_build_object('id',public_id,'active',state='active'))
      into result from ngaren_private.gallery_uploads
      where state <> 'retired' and batch ? fingerprint;
    return result;
  elsif op = 'publish' then
    lock table public.team_gallery in share row exclusive mode;
    if (select count(distinct u.public_id) from jsonb_array_elements(batch) as e
        join ngaren_private.gallery_uploads u on u.public_id=e->>'id'
        where u.state <> 'retired') <> total then
      raise exception 'unknown, stale or duplicate gallery IDs';
    end if;
    -- Constraints apply before the transaction commits, so a failed swap keeps the old gallery.
    delete from public.team_gallery g where not exists
      (select from jsonb_array_elements(batch) as e where e->>'id'=g.public_id);
    insert into public.team_gallery(public_id, month, caption, sort_order, visible)
      select e->>'id', (e->>'month')::smallint, e->>'caption', n::integer, true
      from jsonb_array_elements(batch) with ordinality as entries(e,n)
      on conflict (public_id) do update set month=excluded.month, caption=excluded.caption,
        sort_order=excluded.sort_order, visible=true;
    update ngaren_private.gallery_uploads u set state=case when exists
      (select from public.team_gallery g where g.public_id=u.public_id)
      then 'active' else 'retired' end where state <> 'retired';
    select coalesce(jsonb_agg(public_id),'[]'::jsonb) into result
      from ngaren_private.gallery_uploads where state='retired';
    return result;
  elsif op = 'cleaned' then
    delete from ngaren_private.gallery_uploads where state='retired' and batch ? public_id;
    return 'true'::jsonb;
  else
    raise exception 'unknown gallery operation';
  end if;
end;
$$;
revoke all on function public.gallery_batch(text,jsonb) from public, anon, authenticated;
grant execute on function public.gallery_batch(text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
