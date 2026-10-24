# BuildTrack: Smart Material Waste Monitor

Turn material records into less waste and better planning.

A local-first web application for small construction teams. It records material receipts, usage, returns and
damage, and turns those records into current stock, low-stock alerts, consumption summaries and transparent
waste percentages. It uses simple, explainable calculations. There is no machine learning.

- **Student:** Ansal Sharma, B.Tech Computer Science and Engineering, 7th semester
- **Guide:** Dr. Aparna Pandey
- **Institute:** Bhilai Institute of Technology, Raipur (CSVTU, Bhilai). Session 2026-27
- **Specification:** the project SRS. Where this implementation adds to it or interprets it, the decision is
  listed in [docs/VIVA.md](docs/VIVA.md).

## Documentation

| File | Contents |
|---|---|
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Status of every FR and NFR, how each was verified, corrected traceability |
| [docs/API.md](docs/API.md) | Every endpoint, who may call it, error format and codes |
| [docs/VIVA.md](docs/VIVA.md) | Demo script, likely questions, decisions that differ from the SRS, known limits |

## What it does

- Record **receipts, usage, returns (to store or to supplier) and damaged material** per project.
- **Current stock is never typed in.** It is always calculated from the movement history.
- Rejects invalid quantities and any entry that would make the stock negative, on any day of the history.
- Low-stock alerts (stock at or below the reorder level), consumption and waste summaries, dashboard charts.
- Correct or delete a movement. The whole history is checked again, and a change that would make the stock
  negative on any day is refused.
- Filtered **CSV export**, safe against spreadsheet formula injection.
- Verified **SQLite backup** and a tested **restore** procedure.
- Roles: Site User, Supervisor, Administrator, with project membership.

## Architecture

```
Browser --> NGINX (port 8080) --+-- "/"     --> built React files
                                +-- "/api"  --> Express API --> Prisma --> SQLite (volume /data)
                                                         |
                                                         +--> backups (volume /backups)
```

The API has no published port. Only NGINX can reach it. In development, the Vite dev server plays the role of
NGINX and forwards `/api` to the backend, so the browser always sees a single origin.

| Layer | Technology |
|---|---|
| Frontend | React 19.3, TypeScript, Vite 8, React Router 8, Recharts 3 |
| Backend | Node.js 24 LTS, Express 5, TypeScript, Zod, JWT (HS256), bcryptjs |
| Database | SQLite with Prisma 7 (better-sqlite3 adapter) and Prisma migrations |
| Infrastructure | Docker Compose, NGINX, persistent volumes for the database and backups |
| Tests | Vitest 5 (unit, integration, SRS acceptance, performance) |

## Quick start with Docker (recommended)

You need Docker Desktop (it must be running) and Git.

```powershell
git clone https://github.com/ansal45533-dev/Buildtrack_ansal.git buildtrack
cd buildtrack

# 1. Create the settings file and put your own secret in it (at least 32 characters).
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
#    Open .env and replace the JWT_SECRET value with the text printed above.

# 2. Build and start everything (the first build takes several minutes).
docker compose up -d --build

# 3. OPTIONAL: load demo data. This DELETES all existing data in the database.
docker compose run --rm tools npm run seed
```

Open <http://localhost:8080>.

| Role | Email | Password |
|---|---|---|
| Administrator | admin@buildtrack.test | Admin@12345 |
| Supervisor | supervisor@buildtrack.test | Super@12345 |
| Site User | site@buildtrack.test | Site@12345 |

These are fake demo accounts. Never reuse these passwords anywhere real.

Stop the app and keep the data: `docker compose down`.
**Never run `docker compose down -v`**: the `-v` flag deletes the database and the backups.

If port 8080 is busy, set `WEB_PORT=8081` in `.env` and run `docker compose up -d` again.

## Run without Docker (development)

Needs Node.js 24 LTS and Git.

```powershell
# Terminal 1: backend
cd backend
Copy-Item .env.example .env        # then set JWT_SECRET (at least 32 characters)
npm ci
npx prisma generate
npx prisma migrate deploy
npm run seed                        # optional demo data (deletes existing data)
npm run dev                         # http://localhost:4000

# Terminal 2: frontend
cd frontend
npm ci
npm run dev                         # http://localhost:5173
```

The development login page also shows buttons that fill in the demo accounts. They are not in the production build.

## Tests

```powershell
cd backend
npm test             # all automated tests
npm run typecheck    # TypeScript check of the source and of the tests
cd ../frontend
npm run build        # TypeScript check and production build of the frontend
```

The tests use their **own database file** (`backend/test.db`) and a backup folder in the system temp directory.
A safety check refuses to run if they would touch the real database.

| Kind | What it covers |
|---|---|
| Unit | Stock, waste, consumption rate, reorder status, CSV escaping, date ranges, validation schemas |
| Acceptance | SRS test cases TC-01 to TC-13, end to end through the real API |
| Integration | Returns, history revalidation, archived projects, suppliers, search and filters, dashboard, users, members |
| Performance | Thousands of movements: reads under 2 s, a movement save under 1 s (NFR-02) |

The React screens are checked by hand. There are no automated browser tests.

## Backup and restore

An administrator creates a backup from the **Admin** page (or `POST /api/admin/backup`). The server uses
SQLite's own backup function, then opens the copy and runs an integrity check. Backups are never offered for
download over the web, so database copies are not exposed.

**Docker**

```powershell
docker compose run --rm tools ls /backups                         # list backups
docker compose cp api:/backups/<file>.db .\                       # copy one out to your computer

# Practise on a COPY first (the real database is not touched):
docker compose run --rm tools npx tsx src/scripts/restore.ts <file>.db --target /data/restore-test.db
docker compose run --rm tools rm /data/restore-test.db

# Real restore: stop the API first, then restore, then start it again.
docker compose stop api
docker compose run --rm tools npx tsx src/scripts/restore.ts <file>.db --yes
docker compose start api
```

**Without Docker** (from the `backend` folder)

```powershell
npx tsx src/scripts/restore.ts <file>.db --target ./restore-test.db   # practice copy
# Real restore: stop the API, then
npx tsx src/scripts/restore.ts <file>.db --yes
```

The script checks the backup first, accepts a file name only (no paths), refuses to overwrite the real database
without `--yes`, and saves a `pre-restore-...db` safety copy of whatever it replaces.

## Settings

| Variable | Meaning |
|---|---|
| `JWT_SECRET` | Signing key, at least 32 characters. **Required. Never commit it.** |
| `JWT_EXPIRES_IN_SECONDS` | Login lifetime. Default 28800 (8 hours) |
| `DATABASE_URL` | SQLite file, for example `file:./dev.db` |
| `BACKUP_DIR` | Folder for backups. Default `./backups` |
| `PORT` | API port. Default 4000 |
| `WEB_PORT` | Port published by NGINX in Docker. Default 8080 |

## Business rules

| Metric | Rule |
|---|---|
| Current stock | receipts + returns to store - usage - damaged - returns to supplier. Initial stock is entered as a first receipt |
| Consumption | sum of USAGE in the selected date range |
| Waste | sum of DAMAGED in the selected date range |
| Waste % | waste / (consumption + waste) x 100. Shown as N/A when the denominator is 0 |
| Reorder status | LOW when current stock <= reorder level, otherwise NORMAL |
| Consumption rate | usage / days in the range (both dates included). A historical average, not a forecast |
| Negative stock | Any usage, damage or return-to-supplier that would make the stock negative on any day is rejected |

## Roles

| Action | Site User | Supervisor | Administrator |
|---|:---:|:---:|:---:|
| Sign in, see assigned projects | Yes | Yes | All projects |
| View stock, materials, history, dashboard cards and low-stock list | Yes | Yes | Yes |
| Record movements | Yes | Yes | Yes |
| Correct or delete movements | No | Yes | Yes |
| Manage projects, suppliers, materials, project members | No | Yes | Yes |
| Consumption and waste analytics, CSV export | No | Yes | Yes |
| Manage users, reset passwords, create backups | No | No | Yes |

## Project structure

```
backend/
  prisma/            schema and migrations
  src/
    routes/          URL to controller
    controllers/     request and response only
    services/        business rules (stock, waste, access, backup, export)
    schemas/         Zod validation
    middleware/      auth, roles, validation, errors, request id
    scripts/         demo seed and restore
  tests/             unit, acceptance, integration, performance
frontend/
  src/               pages, components, API client, auth and project context
  nginx.conf         NGINX settings used in Docker
docker-compose.yml   migrate, api, web (and tools, started by hand)
docs/                requirements, API, viva
```

## Security notes

Implemented: bcrypt password hashing (cost 10), JWT with the algorithm pinned to HS256, a secret that must be
at least 32 characters and stays in environment files, role checks on the server for every protected route,
user and role re-read from the database on every request (so role changes apply at once), project access by
membership, Zod validation of every body and query, Prisma parameterized queries, standard error bodies without
stack traces, CSV formula-injection protection, no direct web access to database or backup files, an API with no
published port, NGINX security headers and a Content-Security-Policy, containers running as a non-root user,
and a safety lock that keeps tests away from the real database.

Known gaps (see below): no login attempt limit, no HTTPS in the bundled setup, JWT kept in browser storage.

## Known limitations

- Records depend on manual entry. Unrecorded loss cannot be detected.
- One unit per material, with no unit conversion (as in the SRS).
- Small teams only. SQLite allows one writer at a time (NFR-10). Not load-tested for heavy concurrent writes.
- **No login attempt limit** or account lockout.
- **HTTP only** in the bundled setup. Put it behind HTTPS before real use.
- The login token is kept in the browser (`localStorage`). Logout removes it from the browser, but the token
  stays valid until it expires. A password reset does not cancel tokens already issued.
- Users cannot be deleted or deactivated. Movements are deleted for real (the server log records who did it);
  a separate audit table is future work.
- Dates are calendar days stored at midnight UTC.
- The export log is written but has no screen yet.
- Out of scope, as in the SRS: machine learning, ERP integration, barcode or IoT, billing, cloud multi-tenancy.