# Requirement status

**A** = automated test passes (`cd backend; npm test`). **M** = checked by hand.
Update the test counts below if your own run shows different numbers.

Automated tests: 94 (37 unit, 27 SRS acceptance, 28 integration, 2 performance). The React screens are checked
by hand only.

## Functional requirements

| ID | Requirement | Where | Verification | Result |
|---|---|---|---|---|
| FR-01 | Sign in and out (JWT) | `auth.service`, `middleware/auth`, frontend `auth/` | A: TC-01 (valid, wrong password, forged, expired, unsigned token). M: browser | Pass. Logout is client-side only |
| FR-02 | Role authorization | `requireRole`, `access.service` | A: TC-11, role-change and membership tests. M: role-based menus | Pass |
| FR-03 | Project create, view, update, archive | `projects.service` | A: TC-02, archive test. M: Projects page | Pass |
| FR-04 | Supplier management | `suppliers.service` | A: integration. M: Suppliers page | Pass. No delete, by design |
| FR-05 | Material catalog | `materials.service` | A: TC-02, unit-lock and duplicate tests. M: Materials page | Pass |
| FR-06 | Record receipt | `movements.service` | A: TC-03. M: form | Pass |
| FR-07 | Record usage | `movements.service` | A: TC-04. M: form | Pass |
| FR-08 | Record return (to store, to supplier) | `movements.service` | A: integration. M: form | Pass |
| FR-09 | Record damage | `movements.service` | A: TC-05. M: form | Pass |
| FR-10 | Validate movement | `movement.schema`, `movements.service` | A: TC-07, schema unit tests, unit-mismatch and future-date tests | Pass |
| FR-11 | Calculate current stock | `stock.calc`, `stock.service`, `projectStock.service` | A: TC-03, TC-04, unit tests | Pass |
| FR-12 | Prevent negative stock | `stock.calc`, `movements.service`, `movementEdit.service` | A: TC-08, history tests. M: error message in the form | Pass (rejection, not override) |
| FR-13 | Low-stock alert | `stock.calc`, dashboard | A: TC-06, boundary test. M: badges | Pass |
| FR-14 | Search and filter | `materials.service`, `projectStock.service`, `movementHistory.service` | A: integration (name, supplier, LOW/NORMAL, type, date range). M: UI | Pass |
| FR-15 | Consumption summary | `analytics.service` | A: TC-09, integration | Pass |
| FR-16 | Waste summary | `analytics.calc`, `analytics.service` | A: TC-05, TC-09, unit tests | Pass |
| FR-17 | Dashboard | `dashboard.service`, frontend `DashboardPage` | A: dashboard endpoint. M: cards and charts | Pass. Charts are not tested automatically |
| FR-18 | CSV export | `export.service`, `csv` | A: TC-12 (filters, BOM, injection). M: opened in Excel | Pass |
| FR-19 | Edit or correct a movement | `movementEdit.service` | A: TC-10, history tests | Pass |
| FR-20 | Delete or reverse a movement | `movementEdit.service` | A: integration (needs confirmation, history check) | Pass. Real delete, not a reversal |
| FR-21 | Audit timestamps and user | Prisma models, services | A: integration (created by, updated by, times) | Pass. Only server-log lines for deletes |
| FR-22 | Backup | `backup.service`, `restore.ts` | A: TC-13. M: restore on a copy, locally and in Docker | Pass. The restore script has no automated test |

## Non-functional requirements

| ID | Requirement | Verification | Result |
|---|---|---|---|
| NFR-01 | Usability | M: walkthrough, live form preview, clear messages. Not tried by a new user yet | Partly verified |
| NFR-02 | Performance | A: `tests/performance.test.ts` with 4,700 movements. Measured on the development laptop: slowest read (CSV export of all movements) 91 ms, dashboard 23 ms, one movement save on a 2,000-entry ledger 22 ms. Limits are 2 s and 1 s | Pass |
| NFR-03 | Reliability (same history, same result) | A: unit tests | Pass |
| NFR-04 | Security | A: token, role and access tests. M: NGINX headers, API not reachable from outside | Pass, with the gaps listed in the README |
| NFR-05 | Data integrity | A: the client cannot send a stock total or an owner; validation; transactions | Pass |
| NFR-06 | Maintainability | Service layer, Prisma behind services, `npm run typecheck` | Design verified, no metric |
| NFR-07 | Portability | M: Docker on Windows, fresh `git clone` test. Not tried on macOS or Linux | Partly verified |
| NFR-08 | Recoverability | A: TC-13 backup. M: restore on a copy, locally and in Docker | Pass |
| NFR-09 | Explainability | A: formulas in unit tests. The summary CSV reproduces the numbers | Pass |
| NFR-10 | Scalability boundary | By design: small teams, SQLite. Not load-tested for concurrent writes | As intended |

## Corrected traceability (SRS Appendix A links several requirements to the wrong test case)

| Requirement | SRS Appendix A says | Should be |
|---|---|---|
| FR-02 | TC-02 | TC-11 |
| FR-04 | TC-04 | no SRS test case (covered by an integration test) |
| FR-08 | TC-08 | no SRS test case (TC-08 is the negative-stock test) |
| FR-14, FR-15, FR-17 | TC-13 | TC-13 is the backup test. They are covered by TC-09 and integration tests |
| FR-20, FR-21 | TC-13 | no SRS test case (covered by integration tests) |
| FR-22 | TC-13 | TC-13 (correct) |