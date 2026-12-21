# Deployment

Target topology: **frontend on Vercel**, **API on Railway**, and **PostgreSQL 17 + PostGIS on Neon**.

> **Status:** the database is live on Neon. The API (Railway) and frontend (Vercel) have **not** been deployed. No public URL exists yet. The steps below are the tested local configuration translated to the hosting providers. Follow them with your own accounts, then record the URLs in `DEVELOPMENT_STATUS.md`.

```
Browser ─► https://<project>.vercel.app ──(Next.js rewrite /api/v1/*)──► https://neip-api-production.up.railway.app ─► Postgres + PostGIS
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

## 2. API on Railway

Railway's config-as-code file is deprecated and can't be enabled on new services, so these settings are entered in the service's **Settings** page. The Node version is pinned in `backend/.node-version` (22).

| Setting | Value |
|---|---|
| Source → Root Directory | `/backend` |
| Build → Builder | Railpack (default) |
| Build → Custom Build Command | `npm ci --include=dev && npm run build` (`prisma generate` + `tsc`) |
| Build → Watch Paths | `/backend/**` |
| Deploy → Pre-deploy step | `npx prisma migrate deploy`: applies pending migrations to Neon over `DATABASE_URL_UNPOOLED` before traffic switches |
| Deploy → Custom Start Command | `node dist/server.js` |
| Deploy → Healthcheck | HTTP `GET /health`, timeout 300 s |
| Deploy → Restart Policy | On Failure |
| Deploy → Serverless | Off (avoids cold starts) |
| Scale → Region | US East (Virginia), close to Neon's `aws-us-east-2` |
| Networking → Public domain | `https://neip-api-production.up.railway.app` |

Don't put the seed in the start command. It needs the repository's `data/` folder, which is outside the `/backend` root directory, and Neon is already seeded from your machine (section 1).

Under **Variables**, add:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon **pooled** URL: the `DATABASE_URL` line of `<repo>/.env.local` |
| `DATABASE_URL_UNPOOLED` | Neon **direct** URL: the `DATABASE_URL_UNPOOLED` line |
| `JWT_SECRET` | 48+ random characters: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `NODE_ENV` | `production`: `Secure` cookies and JSON-line logs |
| `CORS_ORIGINS` | Your Vercel URL(s), e.g. `https://neip.vercel.app` |
| `TRUST_PROXY` | `2`: the Vercel rewrite plus Railway's edge proxy, so rate limits see the real client IP |

Railway sets `PORT` itself, and the API reads it. Don't set `ADMIN_*`: the Neon database already has its administrator.

Deploy, then open `https://neip-api-production.up.railway.app/health`. It should report `"database":"connected","postgis":"3.5.7"`.

**Without GitHub:** use the Railway CLI from `backend/`: `npm i -g @railway/cli`, then `railway login`, `railway link`, `railway up`.

## 3. Frontend on Vercel

1. In Vercel, choose **Add New → Project**, import the repository, and set **Root Directory** to `frontend`. Vercel detects Next.js; keep its default build settings.
2. Add the environment variable `BACKEND_URL=https://neip-api-production.up.railway.app` for Production, and for Preview if needed. Use no trailing slash and no `/api/v1`.
3. Deploy, then open `https://<project>.vercel.app`.
4. Go back to Railway and make sure `CORS_ORIGINS` contains this exact URL, including any custom domain. This is what lets admin POST and DELETE requests pass the origin check.

## 4. Post-deploy checklist

- [ ] `https://neip-api-production.up.railway.app/health` reports `database: connected` and a PostGIS version.
- [ ] The home page shows the **DEMO DATA — NOT OFFICIAL STATISTICS** banner, the KPIs and a 37-state map.
- [ ] `/login` → sign in with `ADMIN_EMAIL`, and the admin dashboard loads.
- [ ] Upload a small CSV (Admin → Upload → *Download template*), see validation, import it, then delete it.
- [ ] Change the initial admin password:
  ```bash
  # Locally: the root .env.local already points at Neon
  cd backend && ADMIN_PASSWORD='<new strong password>' npx tsx src/scripts/create-admin.ts --email <ADMIN_EMAIL> --reset
  ```
- [ ] Record the URLs in `DEVELOPMENT_STATUS.md`.

## Operations

- **Cold starts:** Railway keeps the API running unless *Serverless / App sleeping* is enabled. Neon's compute may still pause when idle, which adds a short delay to the first query after a pause.
- **Logs:** the API writes structured JSON lines to stdout (Railway → service → Logs). Import and delete actions are also stored in the `import_logs` table and shown at `/admin/import-logs`.
- **Rotating `JWT_SECRET`:** this invalidates every session immediately.
- **Backups:** use your database provider's backups. Uploaded original files live in `dataset_files` (bytea), so database backups include them.
- **Scaling note:** rate limits are kept in memory, per instance. If you run more than one API instance, move them to a shared store (for example Redis via `rate-limit-redis`).

## Alternative: same host, no proxy

If the frontend and API are on unrelated domains **and** you call the API directly from the browser (not recommended), you must set `COOKIE_SAMESITE=none` (this forces `Secure`), list the frontend in `CORS_ORIGINS`, and expect Safari and Firefox to block third-party cookies. The provided Next.js rewrite avoids all of this.
