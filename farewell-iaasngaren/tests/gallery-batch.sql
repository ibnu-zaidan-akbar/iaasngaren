-- Local test database only, after 007.
begin;
do $$
declare
  hashes jsonb;
  files jsonb;
  batch jsonb;
  removed jsonb;
begin
  assert not has_function_privilege('anon','public.gallery_batch(text,jsonb)','execute');
  assert not has_function_privilege('authenticated','public.gallery_batch(text,jsonb)','execute');
  assert has_function_privilege('service_role','public.gallery_batch(text,jsonb)','execute');
  insert into public.team_gallery(public_id,month) values('ngaren/previews/manual',3);
  select jsonb_agg(lpad(i::text,32,'0')) into hashes from generate_series(1,10) i;
  files := public.gallery_batch('prepare',hashes);
  select jsonb_agg(jsonb_build_object('id', value->>'id','month',4)) into batch from jsonb_each(files);
  assert public.gallery_batch('publish',batch)='[]'::jsonb;
  assert jsonb_array_length(public.team_media()->'gallery')=10;
  perform public.gallery_batch('publish',batch);
  assert jsonb_array_length(public.team_media()->'gallery')=10;
  begin
    perform public.gallery_batch('publish',jsonb_build_array(jsonb_set(batch->0,'{month}','15')));
    raise exception 'invalid batch accepted';
  exception when check_violation then null;
  end;
  assert jsonb_array_length(public.team_media()->'gallery')=10;
  files := public.gallery_batch('prepare_video',jsonb_build_array(repeat('f',32)));
  assert files->repeat('f',32)->>'id' like 'ngaren/gallery/clip-%';
  batch := jsonb_build_array(jsonb_build_object('id',files->repeat('f',32)->>'id'));
  removed := public.gallery_batch('publish',batch);
  assert jsonb_array_length(removed)=10;
  assert (select month is null from public.team_gallery);
  assert jsonb_array_length(public.team_media()->'gallery')=1;
  assert public.gallery_batch('publish',batch) = removed;
  perform public.gallery_batch('cleaned',removed);
  assert public.gallery_batch('publish',batch)='[]'::jsonb;
end;
$$;
rollback;
