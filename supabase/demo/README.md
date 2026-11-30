# Demo project

A separate Supabase project and Vercel deployment filled with invented data, for reviews and demos.
Never point it at a project that holds real data.

## 1. Database (Supabase)

1. Create a new, empty Supabase project (region Europe – Ireland).
2. From this folder:

   ```bash
   npx supabase login
   npx supabase link --project-ref <demo-project-ref>   # asks for the database password
   npx supabase db push                                 # applies every migration
   ```

3. Supabase dashboard → SQL Editor: paste and run `supabase/demo/demo-seed.sql` once.
4. Authentication → Sign In / Providers: turn off "Allow new users to sign up".

## 2. Site (Vercel)

1. Import the repository in Vercel.
2. Environment variables (Project Settings → Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://<demo-project-ref>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the demo project's publishable key
   - `NEXT_PUBLIC_SENTRY_DSN` = `none`
3. Deploy.

Push notifications and Sentry stay off in the demo. No office network is saved, so check-in works
from anywhere.

## Accounts

Password for all: `Demo-Pass-2026`

| Email                                                                                                | Role                        |
| ---------------------------------------------------------------------------------------------------- | --------------------------- |
| owner@demo.test                                                                                      | owner (sees everything)     |
| admin@demo.test                                                                                      | admin with every permission |
| sara@demo.test, karim@demo.test, mona@demo.test, youssef@demo.test, nada@demo.test, omar.k@demo.test | employees                   |

The data: 8 people in 3 teams, 6 clients, 8 projects (one confidential, owners only), 41 tasks in
every status, review rounds, comments and delivered links, 25 days of attendance, points and ranks,
requests and an announcement.
