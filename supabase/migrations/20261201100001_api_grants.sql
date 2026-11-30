-- Newer Supabase projects no longer grant new public tables to the API roles by default, and the
-- earlier migrations relied on that default. Grant them explicitly: row-level security on every
-- table still decides which rows each person sees. `anon` keeps no access.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
