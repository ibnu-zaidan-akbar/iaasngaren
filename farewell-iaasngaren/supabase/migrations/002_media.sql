begin;
-- Only the local operator can publish. Lock the slot and check the old
-- values so a concurrent edit from Table Editor never gets lost.
create or replace function public.publish_scrapbook_slot(
  slot_id text, old_preview text, old_caption text, new_preview text,
  new_original text, new_caption text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if new_preview is null or new_original is null
    or new_preview !~ '^ngaren/previews/[a-z]+-[0-9]{2}-[a-f0-9]{32}$'
    or new_original <> replace(new_preview,'ngaren/previews/','ngaren/originals/')
  then raise exception 'Invalid media pair'; end if;

  update public.scrapbook_slots
    set preview_id = new_preview, caption = new_caption
    where id = slot_id and preview_id is not distinct from old_preview
      and caption is not distinct from old_caption;
  if not found then raise exception 'Slot changed or missing'; end if;

  insert into ngaren_private.originals (preview_id, original_id)
    values (new_preview, new_original)
    on conflict (preview_id) do nothing;
  if not exists (select 1 from ngaren_private.originals
      where preview_id = new_preview and original_id = new_original)
  then raise exception 'Original mismatch'; end if;
end;
$$;
revoke all on function public.publish_scrapbook_slot(text,text,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.publish_scrapbook_slot(text,text,text,text,text,text)
  to service_role;
notify pgrst, 'reload schema';
commit;
