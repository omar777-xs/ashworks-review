-- Client strategy plan and branding links. The client form asks for these two
-- links instead of a logo; they show on the client page and on each of the client's project pages,
-- to everyone who can see the client (the project team, like the brief and branding files).
-- logo_url stays in the table but the app no longer sets it.
alter table public.clients
  add column strategy_url text
    check (strategy_url ~ '^https?://\S+$' and char_length(strategy_url) <= 500),
  add column branding_url text
    check (branding_url ~ '^https?://\S+$' and char_length(branding_url) <= 500);
