# Deployment

Target topology: **frontend on Vercel**, **API on Render**, and **PostgreSQL 17 + PostGIS on Neon**.

> **Status:** the database is live on Neon. The API (Render) and frontend (Vercel) have **not** been deployed. No public URL exists yet. The steps below are the tested local configuration translated to the hosting providers. Follow them with your own accounts, then record the URLs in `DEVELOPMENT_STATUS.md`.

```
Browser ─► https://<project>.vercel.app ──(Next.js rewrite /api/v1/*)──► https://<api>.onrender.com ─► Postgres + PostGIS
```

Because Next.js proxies the API, the browser sees a single origin. The session cookie is first-party, and no CORS configuration is needed in the browser.

## 1. Database: Neon (configured)

The database is **Neon**: project `wild-rain-59500618`, branch `production`, PostgreSQL 17 with PostGIS 3.5. It is declared in `neon.ts` at the repository root.

```bash
npm i -g neon@latest          # or: npx neon@latest …
neon deploy                   # applies neon.ts; writes DATABASE_URL + DATABASE_URL_UNPOOLED to <repo>/.env.local
cd backend
npm run db:deploy             # Prisma Migrate over DATABASE_URL_UNPOOLED (direct)
npm run db:seed               # idempotent; uses DATABASE_URL (pooled)
```

- `DATABASE_URL` is the **pooled** URL (host contains `-pooler`). The running API uses it.
- `DATABASE_URL_UNPOOLED` is the **direct** URL. `schema.prisma` uses it as `directUrl` for migrations.
- The backend reads `<repo>/.env.local` first and then `backend/.env` (`src/config/load-env.ts`). The Prisma CLI loads the same files through `backend/prisma.config.ts`.
- Tests never read `.env.local`. They use `TEST_DATABASE_URL`, a local database whose name must end in `_test`.
- On the Free plan, Neon suspends compute when idle. The first query after a pause takes a moment longer while it wakes up.
- Use `neon checkout dev --create` to get a throwaway branch (7-day TTL, per `neon.ts`) for testing migrations before running them on `production`.

**Already done on 21 Dec 2026:** the migration was applied, and the seed loaded 37 states with boundaries, both workbook sheets and the first administrator.

## 2. API on Render

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint**, pick the repository, and Render reads `render.yaml`.
3. When prompted, set the `sync: false` secrets:

| Variable | Value |
|---|---|
| `CORS_ORIGINS` | Your Vercel URL(s), comma-separated, e.g. `https://neip.vercel.app`. Fill it in after step 3 if you don't know it yet. |
| `DATABASE_URL` | Neon **pooled** URL (from `.env.local` or the Neon console → Connect, with pooling on) |
| `DATABASE_URL_UNPOOLED` | Neon **direct** URL (pooling off) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Optional. The Neon database already has an administrator. Set these only to create an additional one on deploy. |

The Blueprint sets these automatically:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production`: `Secure` cookies and JSON-line logs. Error responses never include stack traces in any environment. |
| `JWT_SECRET` | Generated randomly by Render (`generateValue`) |
| `JWT_EXPIRES_IN` | `8h` |
| `COOKIE_SAMESITE` | `lax` |
| `TRUST_PROXY` | `2`: two proxies, the Vercel rewrite and Render's load balancer, so rate limits see the real client IP |
| `MAX_UPLOAD_MB` | `10` |
| `NODE_VERSION` | `22` |

Build and start commands:

```
build:  npm ci --include=dev && npm run build                 # prisma generate + tsc
start:  npx prisma migrate deploy && npx tsx prisma/seed.ts && node dist/server.js
health: GET /health   → {"status":"ok","database":"connected","postgis":"3.x"}
```

`migrate deploy` applies only pending migrations. The seed is **idempotent**: it upserts geography, creates the admin only if missing, and skips workbook sheets that are already imported. Both are therefore safe on every restart.

> **Renaming the admin later:** changing `ADMIN_EMAIL` creates a *new* administrator on the next deploy. It never modifies or removes the existing one.

4. Wait for the deploy, then open `https://<api>.onrender.com/health`.

**Without the Blueprint**, create a Web Service by hand with root directory `backend` and the same build command, start command, health path and environment variables.

## 3. Frontend on Vercel

1. In Vercel, choose **Add New → Project**, import the repository, and set **Root Directory** to `frontend`. Vercel detects Next.js; keep its default build settings.
2. Add the environment variable `BACKEND_URL=https://<api>.onrender.com` for Production, and for Preview if needed. Use no trailing slash and no `/api/v1`.
3. Deploy, then open `https://<project>.vercel.app`.
4. Go back to Render and make sure `CORS_ORIGINS` contains this exact URL, including any custom domain. This is what lets admin POST and DELETE requests pass the origin check.

## 4. Post-deploy checklist

- [ ] `https://<api>.onrender.com/health` reports `database: connected` and a PostGIS version.
- [ ] The home page shows the **DEMO DATA — NOT OFFICIAL STATISTICS** banner, the KPIs and a 37-state map.
- [ ] `/login` → sign in with `ADMIN_EMAIL`, and the admin dashboard loads.
- [ ] Upload a small CSV (Admin → Upload → *Download template*), see validation, import it, then delete it.
- [ ] Change the initial admin password:
  ```bash
  # Render Shell (paid instances), or locally with DATABASE_URL set to the production connection string
  cd backend && ADMIN_PASSWORD='<new strong password>' npx tsx src/scripts/create-admin.ts --email <ADMIN_EMAIL> --reset
  ```
  Then remove `ADMIN_PASSWORD` from Render's environment.
- [ ] Record the URLs in `DEVELOPMENT_STATUS.md`.

## Operations

- **Cold starts:** free Render services sleep after inactivity, so the first request can take around 30–60 seconds. The frontend shows loading states, and API errors offer a retry.
- **Logs:** the API writes structured JSON lines to stdout (Render → Logs). Import and delete actions are also stored in the `import_logs` table and shown at `/admin/import-logs`.
- **Rotating `JWT_SECRET`:** this invalidates every session immediately.
- **Backups:** use your database provider's backups. Uploaded original files live in `dataset_files` (bytea), so database backups include them.
- **Scaling note:** rate limits are kept in memory, per instance. If you run more than one API instance, move them to a shared store (for example Redis via `rate-limit-redis`).

## Alternative: same host, no proxy

If the frontend and API are on unrelated domains **and** you call the API directly from the browser (not recommended), you must set `COOKIE_SAMESITE=none` (this forces `Secure`), list the frontend in `CORS_ORIGINS`, and expect Safari and Firefox to block third-party cookies. The provided Next.js rewrite avoids all of this.
