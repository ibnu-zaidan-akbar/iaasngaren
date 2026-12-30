-- Keep existing month values for compatibility. New photos need no month.
begin;
alter table public.team_gallery alter column month drop not null;
notify pgrst, 'reload schema';
commit;
