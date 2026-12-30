-- Isolated PostgreSQL only, after 001, 004, 005 and 006.
begin;
do $$
declare
  a uuid := gen_random_uuid();
  media jsonb;
begin
  assert not has_function_privilege('anon','public.team_media()','execute');
  assert not has_function_privilege('authenticated','public.team_media()','execute');
  assert has_function_privilege('service_role','public.team_media()','execute');
  assert not has_table_privilege('authenticated','public.team_gallery','insert');
  assert not has_column_privilege('anon','public.team_profiles','portrait_id','update');
  assert not has_column_privilege('service_role','public.team_profiles','portrait_id','update');
  assert public.team_media()='{"gallery":[],"portraits":{}}'::jsonb;
  insert into public.team_profiles(id,display_name,portrait_id) values(a,a::text,'ngaren/portraits/first');
  insert into ngaren_private.team_posts(owner_id,kind,published,message) values(a,'text',false,'Test');
  assert public.team_media()->'portraits'='{}'::jsonb;
  update ngaren_private.team_posts set published=true where owner_id=a;
  assert public.team_media()->'portraits'->>a::text='ngaren/portraits/first';
  update public.team_profiles set active=false where id=a;
  assert public.team_media()->'portraits'='{}'::jsonb;
  insert into public.team_gallery(public_id,month,sort_order,visible) values
    ('ngaren/gallery/juli',7,20,true), ('hidden',3,0,false), ('maret',3,10,true);
  media := public.team_media();
  assert jsonb_array_length(media->'gallery')=2;
  assert media#>>'{gallery,0,publicId}'='maret';
  assert media#>>'{gallery,1,publicId}'='ngaren/gallery/juli';
  begin
    update public.team_profiles set portrait_id='../invalid' where id=a;
    raise exception 'Invalid portrait was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.team_gallery(public_id,month) values('test',10);
    raise exception 'Invalid month was accepted';
  exception when check_violation then null;
  end;
end;
$$;
rollback;
