# SafeRoute Admin Portal

A standalone React admin portal for the SafeRoute reporter, administrator, and worker workflow. It uses the existing SafeRoute Supabase project when the local environment file is present, and sample data when it is not.

The build uses Webpack and Babel, so it does not load Rolldown’s native `.node` addon, which Windows Application Control blocked on this machine.

## Run locally

```sh
npm install
npm run dev
```

Create a production bundle with `npm run build`.

## GitHub and Netlify deployment

Suggested GitHub repository name: `saferoute-admin-portal`.

From PowerShell, create the GitHub repository with that name first, then push this project:

```powershell
cd C:\Ahmed\saferoute-admin
git init
git add .
git commit -m "Initial SafeRoute admin portal"
git branch -M main
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/saferoute-admin-portal.git
git push -u origin main
```

In Netlify, choose **Add new project → Import an existing project**, connect GitHub, and select `saferoute-admin-portal`. The root `netlify.toml` sets the build command to `npm run build`, publishes `dist`, and sends app routes to `index.html`.

Before the first deploy, add these site environment variables in **Project configuration → Environment variables**. Set their scope to include **Builds**, then trigger a new deploy:

| Key | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your SafeRoute Supabase project URL, such as `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The project's publishable key from Supabase API settings |

These values are read at build time and included in the browser bundle. Use only the publishable key with the project's RLS policies; never use a Supabase secret or `service_role` key here. Keep `.env` out of Git; this repository already ignores it.

The existing Supabase project still needs its owner to enable Data API access for the public tables before the deployed admin portal can load live reports.

## Included admin workflows

- Review and search sample reports, then filter by status, priority, category, area, team, and report date.
- Open a report to review its location, reporter details, sample photo preview, and status history.
- Change priority or status, set a target date, and assign a team and worker.
- Add internal notes that are marked staff-only in the interface.
- Request more information, mark a report as a duplicate, reject it, or close it with a recorded reason.
- View the sample map, assignment board, team workload, activity log, and demo analytics.
- Export the current filtered report list to CSV.

## Supabase setup

The admin UI reads and updates reports through `src/data/reportRepository.js`. Copy `.env.example` to `.env` and set `NEXT_PUBLIC_SUPABASE_URL` plus `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never put a Supabase secret or service-role key in the browser app. The local `.env` file is ignored by Git.

When configured, the portal signs administrators in with Supabase Auth and requires a matching row in `public.profiles` with `role = 'admin'`. It reads `reports`, `profiles`, `assignments`, `report_photos`, `report_status_updates`, and internal `report_messages`. Worker completion images are loaded from the existing `report-photos` bucket.

The project has reporter/worker RLS rules plus the admin policies from `supabase/migrations/20261209_admin_access.sql`. The policies were applied without changing the existing reporter/worker rules. The six `public` tables still need to be exposed in Data API settings; the current dashboard account does not have permission to change those settings. A project owner can expose `public` and enable only the six tables listed above. Do not disable RLS. To sign in, use an Auth user whose matching profile row has `id` equal to the Auth user UUID and `role` set to `admin`.

Teams are still local labels because the existing schema has no teams table or team field on assignments. Worker assignments, due dates, status changes, history, and internal notes use the existing tables.

The SVG scene in the report drawer is a sample preview for the mock data, not an uploaded evidence photo.
