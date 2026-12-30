begin;
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select conname from pg_constraint
    where conrelid = 'ngaren_private.team_posts'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%duration%'
  loop
    execute format('alter table ngaren_private.team_posts drop constraint %I', constraint_name);
  end loop;
end $$;

alter table ngaren_private.team_posts
  add constraint team_posts_content_check check (case when kind='text' then
    message is not null and length(message) between 1 and 3000 and message ~ '[^[:space:]]'
    and video_id is null and bytes is null and duration is null
  else
    message is null and video_id is not null and bytes is not null and bytes between 1 and 60000000
    and duration is not null and duration>0 and duration<=600 end);
commit;
