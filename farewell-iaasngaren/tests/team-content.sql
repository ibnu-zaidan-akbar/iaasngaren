-- Run only on an isolated database with migrations 001, 004 and 005.
begin;
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  x text := repeat('a',64);
  y text := repeat('b',64);
  v uuid;
  w uuid;
begin
  assert not has_function_privilege('anon','public.team_content(text,text,text,text,boolean,uuid,integer,numeric)','execute');
  assert not has_function_privilege('authenticated','public.team_cleanup(uuid)','execute');
  assert has_function_privilege('service_role','public.team_content(text,text,text,text,boolean,uuid,integer,numeric)','execute');
  insert into public.team_profiles(id,display_name) values(a,a::text),(b,b::text);
  perform public.team_session('login',x,a,true);
  perform public.team_session('login',y,b,true);
  assert public.team_content('mine')->>'error'='unauthorized';
  perform public.team_content('save',x,body=>'draft',visible=>false);
  assert public.team_content('list')->'items'='[]'::jsonb;
  assert public.team_content('mine',y)->'items'='[]'::jsonb;
  assert public.team_content('delete',y,'text')->>'error'='not_found';
  perform public.team_content('save',x,body=>'published');
  assert public.team_content('list')#>>'{items,0,message}'='published';
  v := (public.team_content('reserve',x)->>'ticket')::uuid;
  assert public.team_content('verify',y,ticket=>v)->>'error'='invalid_ticket';
  begin
    perform public.team_content('finish',x,ticket=>v,size_bytes=>1000,seconds=>120.01);
    raise exception 'oversized duration';
  exception when check_violation then null; end;
  perform public.team_content('finish',x,visible=>false,ticket=>v,size_bytes=>100000000,seconds=>120);
  assert public.team_content('verify',x,ticket=>v)->>'error'='invalid_ticket';
  assert jsonb_array_length(public.team_content('list')->'items')=1;
  assert jsonb_array_length(public.team_content('mine',x)->'items')=2;
  perform public.team_content('publish',x,'video',visible=>true);
  perform public.team_content('publish',x,'text',visible=>false);
  assert public.team_content('list')#>>'{items,0,videoId}'=v::text;
  w := (public.team_content('reserve',x)->>'ticket')::uuid;
  assert public.team_content('finish',x,ticket=>w,size_bytes=>30,seconds=>4)->>'retired'=v::text;
  assert public.team_cleanup()=jsonb_build_array(v);
  assert public.team_cleanup(v)='[]'::jsonb;
  assert public.team_content('delete',x,'video')->>'retired'=w::text;
  assert public.team_content('list')->'items'='[]'::jsonb;
  for i in 1..4 loop perform public.team_content('reserve',x); end loop;
  assert public.team_content('reserve',x)->>'error'='try_later';
  assert public.team_cleanup(w)='[]'::jsonb;
  v := (public.team_content('reserve',y)->>'ticket')::uuid;
  update ngaren_private.team_uploads set created_at=now()-interval '3 hours' where id=v;
  assert public.team_cleanup()=jsonb_build_array(v);
  assert public.team_content('verify',y,ticket=>v)->>'error'='invalid_ticket';
  assert public.team_cleanup(v)='[]'::jsonb;
  update public.team_profiles set active=false where id=a;
  assert public.team_content('mine',x)->>'error'='unauthorized';
end;
$$;
rollback;
