# Database backups

The Supabase free plan keeps no backups you can download, so GitHub takes one every night
(`.github/workflows/backup.yml`, 02:30 Cairo). Each backup is the whole database (roles, schema and
data, including the sign-in accounts), encrypted with AES-256, and kept for **90 days** as a private
artifact of the run. Nothing is committed to the repository.

## The two secrets

Set once in GitHub → the repository → Settings → Secrets and variables → Actions:

| Secret              | Where it comes from                                                                                                                                               |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_DB_URL`   | Supabase dashboard → **Connect** → **Session pooler** connection string, with the database password in place of `[YOUR-PASSWORD]` (GitHub runners are IPv4 only). |
| `BACKUP_PASSPHRASE` | Any long passphrase. **Keep a copy outside GitHub** (password manager, the owner's phone): without it no backup can be opened, and GitHub never shows it again.   |

If the database password changes, update `SUPABASE_DB_URL`, or the nightly run fails (GitHub e-mails
the repository owner when a run fails).

## In the site

Owners see every night in **Settings → Backups**: the last run (ok or failed), and for any month each day with a **Download** link to its GitHub run (sign in with the ASH account there). Each backup holds all the data up to its day, so the last backup of a month covers the whole month. The workflow records each run in `public.backup_runs`.

## Take a backup now

GitHub → Actions → **Backup** → Run workflow. Or: `gh workflow run backup.yml`.

## Open a backup

1. GitHub → Actions → Backup → pick a run → Artifacts → download `ashworks-YYYY-MM-DD` (a zip that
   holds `ashworks-YYYY-MM-DD.tar.gz.gpg`).
2. Decrypt and unpack (asks for the passphrase):

   ```
   gpg -d ashworks-YYYY-MM-DD.tar.gz.gpg | tar -xz
   ```

   This gives `roles.sql`, `schema.sql` and `data.sql`.

## Restore

Restore into a **new, empty** Supabase project (never over the live one): create the project, take
its Session pooler connection string, then run (needs `psql`):

```
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql \
  --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql \
  --dbname "<new project connection string>"
```

Then point the site at the new project (`.env`: the project URL and publishable key), set the same
Auth settings as the old project, and redeploy. The pg_cron jobs, Vault secret `push_hook_secret`,
Edge Function `send-push` and its secrets are not part of the database dump: set them again as
described in docs/architecture.md.
