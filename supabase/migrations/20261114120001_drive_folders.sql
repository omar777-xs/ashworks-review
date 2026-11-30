-- A Google Drive folder link on each client and each project (files stay on Drive).
alter table public.clients add column drive_url text check (drive_url ~ '^https?://' and char_length(drive_url) <= 500);
alter table public.projects add column drive_url text check (drive_url ~ '^https?://' and char_length(drive_url) <= 500);
