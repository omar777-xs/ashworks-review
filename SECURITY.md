# Security runbook

What to do when something looks wrong. Keep it short and act fast; write down what you saw and when.

## 1. Tell someone

The developer first, then the owners. Do not delete anything while you look:
the audit log and the backups are the evidence.

## 2. Look

- **Audit log:** Settings → Log (owners only). Accounts created, role and permission changes,
  temporary passwords, deleted clients / projects / tasks / requests, deductions.
- **Errors:** Sentry (the project set by NEXT_PUBLIC_SENTRY_DSN).
- **Is the site up:** Sentry uptime monitor on the sign-in page (checks every 5 minutes, e-mails
  the Sentry account owner after two failed checks).
- **Database and sign-in logs:** Supabase dashboard → Logs.

## 3. Stop an account

| Situation                                 | Do                                                                                                                                |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Someone left, or an account is misused    | Settings → the person → turn **Active** off. They are signed out on their next page.                                              |
| A password may be known to someone else   | An owner sets a **temporary password** for that person in Settings: it ends all their sessions.                                   |
| An owner's own account may be compromised | The other owner sets a temporary password for them. If no owner can sign in, use the Supabase dashboard (Authentication → Users). |

## 4. Rotate a secret

Never put a secret in the repository or in a `NEXT_PUBLIC_` variable. `.env` holds only values that
are public by design: the Supabase URL and publishable key, the Sentry DSN, and the push (VAPID)
public key.

| Secret                                          | Where it lives                                                  | After changing it                                                                                 |
| ----------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Supabase database password                      | Supabase → Database → Settings                                  | Update the GitHub secret `SUPABASE_DB_URL` (nightly backup). The site does not use this password. |
| `PUSH_HOOK_SECRET`                              | Supabase Edge Function secrets **and** Vault `push_hook_secret` | Set the same new value in both places, or push notifications stop.                                |
| VAPID keys (`VAPID_PRIVATE_KEY` / public key)   | Supabase Edge Function secrets; public key also in `.env`       | Every device must turn notifications on again (old subscriptions stop working).                   |
| `BACKUP_PASSPHRASE`                             | GitHub repository secrets (and a copy kept outside GitHub)      | Older backups still need the **old** passphrase: keep it until they expire (90 days).             |
| GitHub, Vercel, Supabase, Sentry, Google logins | Each service's account settings                                 | Turn on two-step sign-in there; review who has access.                                            |

## 5. Restore data

Nightly encrypted backups, kept 90 days: see `docs/backups.md`. Restore into a **new** project,
never over the live one.

## 6. After

Write down what happened, what was done, and what to change so it does not happen again.
