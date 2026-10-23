# Viva and demonstration guide

## One-minute pitch

Small construction teams track cement, steel, tiles and pipes in notebooks, so waste and shortages show up late.
BuildTrack records every material movement (receipt, usage, return, damage). Stock is never typed in: it is
calculated from those records, so every number can be traced and reproduced. It warns when stock reaches the
reorder level and shows waste as a percentage. The calculations are plain arithmetic, so they are easy to
explain and check.

## Live demo (about 10 minutes)

1. `docker compose ps`: three containers, and the API has no public port.
2. Sign in as **Supervisor**. Dashboard: cards, low-stock list, the two charts.
3. Open **Cement OPC 43**: stock 80 bag, the full history.
4. Record a **usage** of 18. Stock becomes 62 at once.
5. Try a usage of 500. It is **rejected** and the stock does not change.
6. Record a **damaged** quantity. Open the dashboard and show the waste percentage change.
7. Show a LOW material (Floor Tiles, Interior Paint). Explain: LOW means stock is at or below the reorder level.
8. **Correct** a movement. Then try to make an early receipt smaller: it is refused because a later day would go
   negative.
9. Filter the history by type and dates. Open **Reports**, download the CSV, open it in Excel.
10. Sign in as **Site User**: no Reports, Projects or Admin, and no Edit or Delete buttons.
11. Sign in as **Administrator**: create a backup from the Admin page.
12. In a terminal: `cd backend; npm test`. Point at the SRS test cases TC-01 to TC-13.

## Questions you may get

**Why no machine learning?** The official MVP asks for simple calculations. Rules are easy to explain and
check, and a forecast would be wrong without enough history.

**Where is the stock stored?** Nowhere. It is calculated from the movements every time (NFR-05). A stored total
can drift away from the truth.

**How do you stop negative stock?** The server replays the whole history with the new entry. If the balance goes
below zero on any day, the entry is refused and nothing is saved. This also covers corrections and deletes.

**Two people save at the same moment?** The check and the insert run in one transaction on one SQLite
connection, so requests are handled one after another. I have not load-tested heavy concurrent writes. NFR-10
limits the scope to small teams.

**How is waste calculated?** Damaged quantity divided by (usage plus damaged), times 100, for the selected
dates. If both are zero it shows N/A instead of dividing by zero.

**What is the consumption rate?** Usage divided by the days in the range. It is a historical average, not a
prediction, and the screen says so.

**How are passwords stored?** Only as bcrypt hashes (cost 10). The minimum length is 10 characters, and the
maximum is 72 bytes because bcrypt ignores the rest, so longer passwords are refused instead of cut.

**How does login work?** The server checks the password and returns a signed token (HS256, 8 hours). The secret
is in an environment file and must be at least 32 characters. On every request the server also reads the user
from the database, so a role change applies at once. Logout removes the token from the browser; the server
cannot cancel an issued token (JWT is stateless).

**How do you prevent SQL injection?** Prisma uses parameterized queries, and every body and query string is
validated with Zod first.

**What about CORS?** The browser only talks to one origin: NGINX in Docker, the Vite proxy in development. No
cross-origin access is allowed.

**Why NGINX and Docker?** NGINX serves the React files and forwards `/api`. The API has no public port. Volumes
keep the database and backups when containers are replaced. It also runs the same on any computer (NFR-07).

**How do you back up and restore?** SQLite's backup function makes a consistent copy, which is opened and
checked at once. The restore script checks the file, keeps a safety copy, and defaults to a practice copy. A
backup you never restored is only a hope, so I tested restoring on a copy, locally and in Docker.

**Why are deletes real deletes?** An audit table needs a schema change that did not fit the one-month scope.
The server log records who deleted what. Soft delete with an audit table is the first improvement I would make.

**How did you test it?** Unit tests for the formulas, an acceptance test for each SRS case TC-01 to TC-13,
integration tests for the extra rules, and a performance test with thousands of movements. Tests use their own
database. The React screens are checked by hand.

**Biggest limitation?** The system is only as accurate as the entries. Unrecorded loss cannot be found.

**What next?** Login attempt limit, HTTPS, soft delete with an audit table, user deactivation, barcode or QR
entry, purchase orders, cost tracking.

## Decisions that differ from, or add to, the SRS

| Topic | SRS | Implemented | Why |
|---|---|---|---|
| UNUSED waste type | Mentioned in the waste formula, but not a movement type | Not implemented. Waste is DAMAGED only | Keeps FR-09 and the formula consistent |
| Opening stock | Optional field | No field. Initial stock is a first receipt | Allowed by the SRS, one rule less |
| Negative stock | Reject or supervisor override | Always reject. Checked over the whole history | The default in the SRS, and safer |
| Admin | Accounts and backups only | Also has every Supervisor right | Easier demo and support |
| Site User corrections | Not stated | Not allowed | Matches the "unauthorized corrections" risk |
| Project membership | Mentioned ("assigned projects") but no table | `ProjectMember` table and a Members screen | Needed to enforce project access |
| Endpoints | Table 13 | Added suppliers, auth/me, materials/:id, members, admin users, health | Needed by the screens |
| Waste when denominator is 0 | "N/A or 0" | N/A | Not misleading |
| Unit change | One unit per material | The unit is locked once movements exist | Avoids unit confusion |
| Archived project | "Archive" | Read-only, can be restored | History is kept |
| Quantity type | Numeric | Decimal numbers rounded to 3 places, 0.001 to 1,000,000 | SQLite has no exact decimal type |
| Date tolerance | "Configured" | One day in the future | Time zone differences |
| Dashboard charts | Not specified | Stock as a percent of the reorder level, because materials use different units | Bars in different units cannot be compared |
| Analytics and export | Supervisor capability | Same | Follows Table 2 |
| Appendix A traceability | Several wrong links | Corrected in docs/REQUIREMENTS.md | Accuracy |
| Delete or reverse | Either | Real delete, needs confirmation | See above |

## Say these before you are asked

- No login attempt limit, no HTTPS in the bundled setup, the login token is kept in the browser.
- Real delete without an audit table. Users cannot be deleted or deactivated.
- React screens are tested by hand only.
- Not load-tested for many writers. Not tried on macOS or Linux.
- One unit per material and manual entry, as the SRS says.