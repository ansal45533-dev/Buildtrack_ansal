# API

Base path: `/api`. JSON in, JSON out (except the CSV export). Every route except `/health` and `/auth/login`
needs the header `Authorization: Bearer <token>`.

A "project member" is a user listed in the project. Administrators can open every project. A project you may not
open answers `404`, the same as a project that does not exist.

## Success and error bodies

Success returns the data directly. Errors always look like this:

```json
{ "error": { "code": "INSUFFICIENT_STOCK", "message": "Quantity exceeds available stock (available: 45 bag)", "request_id": "..." } }
```

`request_id` is also sent in the `X-Request-Id` header and appears in the server log.

## Endpoints

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/health` | anyone | Service check |
| POST | `/auth/login` | anyone | Body `{ email, password }`. Returns `{ token, user }` |
| GET | `/auth/me` | any signed-in user | The current user |
| GET | `/projects?status=` | any | Projects the user may open |
| POST | `/projects` | Supervisor, Admin | Create a project (the creator becomes a member) |
| PUT | `/projects/:id` | Supervisor, Admin | Change name, location or `status` (ACTIVE or ARCHIVED) |
| GET | `/projects/:id/members` | Supervisor, Admin | Members and people who can be added |
| POST | `/projects/:id/members` | Supervisor, Admin | Body `{ userId }` |
| DELETE | `/projects/:id/members/:userId` | Supervisor, Admin | Remove a member (not the creator, not yourself) |
| GET | `/suppliers?q=` | any | List and search suppliers |
| POST | `/suppliers` | Supervisor, Admin | Create |
| PUT | `/suppliers/:id` | Supervisor, Admin | Update |
| GET | `/projects/:id/materials?q=&supplierId=` | member | List and search materials |
| POST | `/projects/:id/materials` | Supervisor, Admin | Body `{ name, unit, reorderLevel, supplierId? }` |
| GET | `/materials/:id` | member | One material with its current stock |
| PUT | `/materials/:id` | Supervisor, Admin | Update. The unit is locked once movements exist |
| GET | `/materials/:id/movements?type=&from=&to=&limit=&offset=` | member | History, newest first |
| POST | `/materials/:id/movements` | member (any role) | Body `{ type, quantity, date, reference?, note?, unit? }` |
| PUT | `/movements/:id` | Supervisor, Admin | Correct `type`, `quantity`, `date`, `reference`, `note` |
| DELETE | `/movements/:id?confirm=true` | Supervisor, Admin | Delete (needs `confirm=true`) |
| GET | `/projects/:id/stock?state=&q=&supplierId=` | member | Current stock and LOW or NORMAL per material |
| GET | `/projects/:id/analytics?from=&to=` | Supervisor, Admin | Consumption, waste, waste %, rate per day |
| GET | `/projects/:id/dashboard?from=&to=` | member | Cards, low-stock list, recent movements, chart data (usage chart for Supervisor, Admin only) |
| GET | `/projects/:id/export.csv?report=&from=&to=&type=&materialId=` | Supervisor, Admin | `report` is `movements` (default) or `summary` |
| GET | `/admin/users` | Admin | List users |
| POST | `/admin/users` | Admin | Create a user |
| PUT | `/admin/users/:id` | Admin | Change name or role (not your own role) |
| POST | `/admin/users/:id/password` | Admin | Set a new password |
| POST | `/admin/backup` | Admin | Create a verified backup |

Movement types: `RECEIPT`, `USAGE`, `RETURN_TO_STORE`, `RETURN_TO_SUPPLIER`, `DAMAGED`.
Quantities: 0.001 to 1,000,000, up to 3 decimals. Dates: `YYYY-MM-DD`, not more than one day in the future.
Passwords: at least 10 characters with a letter and a number, at most 72 bytes.

## Example: record a usage

```
POST /api/materials/1/movements
Authorization: Bearer <token>
Content-Type: application/json

{ "type": "USAGE", "quantity": 18, "date": "2026-09-21", "note": "Ground floor masonry" }
```

```json
{
  "movement": { "id": 31, "materialId": 1, "type": "USAGE", "quantity": 18, "createdById": 2, "updatedById": null },
  "stock": { "material_id": 1, "name": "Cement OPC 43", "unit": "bag", "current_stock": 62,
             "reorder_level": 50, "reorder_status": "NORMAL", "last_updated": "2026-09-21T10:00:00.000Z" }
}
```

## Error codes

| Status | Codes |
|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_JSON`, `UNIT_MISMATCH`, `CONFIRMATION_REQUIRED`, `ADMIN_NEEDS_NO_MEMBERSHIP` |
| 401 | `UNAUTHENTICATED`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND`, `PROJECT_NOT_FOUND`, `MATERIAL_NOT_FOUND`, `MOVEMENT_NOT_FOUND`, `SUPPLIER_NOT_FOUND`, `USER_NOT_FOUND`, `MEMBER_NOT_FOUND` |
| 409 | `INSUFFICIENT_STOCK`, `UNIT_LOCKED`, `DUPLICATE_MATERIAL`, `PROJECT_ARCHIVED`, `EMAIL_TAKEN`, `ALREADY_MEMBER`, `CANNOT_CHANGE_OWN_ROLE`, `CANNOT_REMOVE_CREATOR`, `CANNOT_REMOVE_SELF` |
| 413 | `EXPORT_TOO_LARGE`, `PAYLOAD_TOO_LARGE` |
| 500 | `INTERNAL_ERROR`, `BACKUP_FAILED` |