-- Project colour, picked on the project form and used to tell projects apart in the calendar.
-- Null means "not picked": the app falls back to a colour derived from the project id.
alter table public.projects
  add column color text check (color ~ '^#[0-9a-f]{6}$');
