-- Supabase cloud ships public.rls_auto_enable() (an event-trigger helper), and migration
-- 20261107150005 revokes it from the API roles. A fresh local database (the CI tests) does
-- not have it, so this creates an empty stand-in only when it is missing.
-- On the real project the function exists and this file does nothing.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is null then
    create function public.rls_auto_enable() returns event_trigger
    language plpgsql as $f$ begin end $f$;
  end if;
end $$;
