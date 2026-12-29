# EventSphere Developer Guide

This guide is for developers who need to run, maintain or extend the codebase. It documents the architecture, conventions, configuration and extension points.

---

## 1. Technology stack

| Layer | Technology | Version (verified) |
| --- | --- | --- |
| Runtime | Node.js | 26 (Node 18+ supported) |
| Backend | Express.js | 5 |
| Database | MongoDB Atlas via Mongoose | 9 |
| Auth | jsonwebtoken + bcryptjs | JWT bearer tokens in JSON |
| Real-time | Socket.IO | 4 |
| Validation/security | express-validator, Helmet, CORS, in-place NoSQL sanitizer, XSS middleware, express-rate-limit | — |
| File uploads | Multer | 2 |
| Email | Nodemailer | SMTP (optional) |
| Frontend | React + Vite + Tailwind CSS | 18 / 5 / 3 |
| Frontend libs | React Router, Axios, Context API, Lucide React, Recharts, socket.io-client | — |
| Testing | Node's built-in `node:test` | — |

---

## 2. Directory layout and responsibilities

```
backend/
├── controllers/   One module per resource: request orchestration and responses.
├── models/        Mongoose schemas; all new fields are additive.
├── routes/        Express Router definitions; mounted in server.js under /api/v1.
├── middleware/    auth/role/ownership, validation, error handler, rate limiters.
├── utils/         sendEmail, socket, notify, activity, upload, reminderScheduler.
├── scripts/       inspectDatabase, seedAdmin, setupTestData, startTestServer.
├── tests/         integration.test.js — 12 end-to-end tests.
└── server.js      App bootstrap, CORS, route mounts, Socket.IO, static /uploads.
frontend/src/
├── api/client.js       Axios instance, Authorization header, normalized errors.
├── context/            AuthContext, ToastContext, SocketContext.
├── hooks/              useAsync and other reusable hooks.
├── components/         Layouts, UI kit, dashboards shell, FloorPlanCanvas.
├── pages/public/       Home, expos, expo detail, exhibitors, about, contact.
├── pages/auth/         Login, register, forgot/reset, verify.
├── pages/dashboards/   DashboardPage router + four role panel sets.
└── pages/shared/       Notifications, Messages, Support, Profile.
```

---

## 3. Configuration

Copy `backend/.env.example` to `backend/.env` and fill in local values. **Never commit real secrets.** The existing production `.env` was preserved; only its variable names were inspected.

Important variables:

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port (default `5000`) |
| `MONGO_URI` | MongoDB Atlas connection string including database name |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Signing key and TTL for bearer tokens |
| `CLIENT_URL`, `FRONTEND_URL` | Comma-separated allowed CORS/socket origins |
| `EMAIL_USER`, `EMAIL_PASS` | SMTP credentials (optional; delivery skipped in test) |
| `ADMIN_NAME/EMAIL/PASSWORD` | Used only by `npm run seed:admin`; never overwrites an existing admin |
| `TEST_ACCOUNT_PASSWORD` | Used only by `npm run seed:accounts`; compliant fallback: `EventSphere!Test2026` |
| `TRUST_PROXY` | Set `true` only behind a trusted reverse proxy |

Frontend configuration (`frontend/.env.example`):

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | REST base URL, e.g. `http://localhost:5000/api/v1` |
| `VITE_SOCKET_URL` | Socket.IO server URL, e.g. `http://localhost:5000` |

---

## 4. Running the project

```powershell
# Terminal 1 — API (live database)
cd backend
npm install
npm run dev

# Terminal 2 — Client
cd frontend
npm install
npm run dev
```

Production build: `cd frontend && npm run build`. The build emits a standard chunk-size warning because of Recharts and the shared UI kit; it does not affect correctness.

### 4.1 Test account seeding

```powershell
cd backend
$env:TEST_ACCOUNT_PASSWORD = "YourLocalTestPassword!"
npm run seed:accounts
```

`TEST_ACCOUNT_PASSWORD` is optional; when unset, the compliant fallback `EventSphere!Test2026` is used. The script creates only missing users for `admin.test@eventsphere.local`, `organizer.test@eventsphere.local`, `exhibitor.test@eventsphere.local` and `attendee.test@eventsphere.local`, skips existing emails without modification, refuses to run when `NODE_ENV=production`, and prints only `Created:`/`Skipped:` lines with the email.

Database inspection (read-only):

```powershell
cd backend
npm run inspect:db
```

### 4.2 One-time session-registration repair

An attendee must have an active expo registration before joining that expo's
sessions. Cancelling an expo registration now also cancels the attendee's active
session registrations for that expo. To repair records created before this rule,
run the scoped repair script manually:

```powershell
cd backend
npm run fix:orphan-session-registrations -- --dry-run   # preview only
npm run fix:orphan-session-registrations                # apply
```

The script cancels only active `SessionRegistration` records that have no
`Registered`/`Attended` parent `ExpoRegistration`. It never deletes records,
never touches unrelated data and restores session seats by removing those rows
from the active registration count. It is safe to run again.

---

## 5. Architectural decisions

1. **Additive evolution, not a rewrite.** The pre-existing backend was extended. No collection was dropped and no existing password was changed. All new schema fields are optional with safe defaults.
2. **JWT with server-side invalidation.** Tokens are returned in JSON and stored in `localStorage`. `tokenVersion` on the user document is incremented on logout and password reset, invalidating older tokens.
3. **Selective rate limiting.** `generalLimiter` applies to `/api/v1`; a stricter `selectiveAuthLimiter` applies only to credential endpoints (`register`, `login`, `forgot-password`, `reset-password`). Session checks such as `/auth/me` are not throttled by the login limiter, which prevents spurious logouts during rapid navigation.
4. **Origin flexibility.** CORS and Socket.IO always allow local development origins (`localhost`/`127.0.0.1` on ports 3000, 5173, 5174) plus configured `CLIENT_URL`/`FRONTEND_URL`.
5. **Safe public surfaces.** Public controllers select explicit fields and never expose emails or private contact data. Public map data includes only published expos.
6. **Ownership enforcement.** Organizer-only resources verify `expo.organizer === req.user.id` before mutation; cross-organizer access returns 403.
7. **Room-scoped real time.** On authentication, sockets join `user:<id>` and expo rooms. `notify.js` emits `notification:new`, `message:new`, `expo:updated` and `booth:updated` to the right room after database writes.
8. **Graceful email degradation.** `sendEmail.js` logs and continues when SMTP is not configured; `NODE_ENV=test` disables delivery entirely.
9. **Error handling.** All controllers use `asyncHandler`; a single `globalErrorHandler` converts Mongoose/validation/JWT errors into consistent `{ success:false, message }` responses.

---

## 6. Data model overview

Core collections (pre-existing): `users`, `expos`, `halls`, `booths`, `speakers`, `sessions`, `expoapplications`, `boothreservations`, `exporegistrations`, `sessionregistrations`, `sessionbookmarks`, `exhibitorprofiles`, `reviews`.

Added collections: `notifications`, `conversations`, `messages`, `feedback`, `supporttickets`, `activitylogs`, `reminders`, `consentrecords`.

`FloorPlan` gained `zones`, `canvasSettings` and `entrance` for the interactive SVG map. Public expo detail includes published plan metadata through `/public/expos/:expoId/map`.

---

## 7. Testing workflow

Tests run against a **separate** `eventsphere_test` database on port 5001. The live database is never touched.

```powershell
cd backend
npm run test:setup      # once: creates isolated test users/admin
npm run server:test     # terminal A: isolated API on port 5001
npm test                # terminal B: 12 integration tests
```

To stop a background server on Windows:

```powershell
Get-NetTCPConnection -LocalPort 5001 -State Listen |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

---

## 8. Extending the system

- **New resource:** create a Mongoose model, controller with `asyncHandler`, a Router, then mount it in `server.js`. Add a route entry to `docs/API_REFERENCE.md` and the Postman collection.
- **New real-time event:** add the emit in `utils/notify.js` or `utils/socket.js` and a matching listener in `frontend/src/context/SocketContext.jsx`.
- **New dashboard tab:** add the panel component under `pages/dashboards/panels/` and register it in `DashboardPage.jsx` and the sidebar nav. Tabs use `?tab=<key>` query parameters so links are shareable.
- **New analytics chart:** add an aggregation to `controllers/analyticsController.js` and a Recharts card to the relevant overview panel. Never hard-code chart values.

---

## 9. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| CORS error in browser | Ensure the origin is in `CLIENT_URL`/`FRONTEND_URL`; local dev ports are allowed by default. |
| `429` on `/auth/me` | Only credential endpoints should be rate-limited; verify `selectiveAuthLimiter` mounting. |
| Session lost on network error | `AuthContext` must only clear the token on HTTP 401, not on other failures. |
| `express-mongo-sanitize` crash on Express 5 | Use the in-place `noSqlProtection` middleware in `middleware/` instead of the package. |
| Emails not arriving | SMTP not configured or `NODE_ENV=test`; in-app notifications still work. |
| Floor plan shows no published map | Publish the plan in the organizer workspace; public map shows only `status: "Published"`. |
