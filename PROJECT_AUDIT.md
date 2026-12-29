# PROJECT AUDIT — EventSphere Management System

**Audit date:** 2026-11-27
**Workspace used for development:** `C:\Users\user\Documents\MERN-EventSphere_Management\EventSphere`
**Project root identification:** The harness initially opened `C:\Users\user\Documents\Default Project`, which was empty. The real existing project was located on disk in three copies (Documents, Desktop, Downloads). The Documents copy was selected as canonical; the Documents and Desktop copies were verified byte-identical for all source files. No source was deleted or replaced.

---

## 1. Current Architecture

| Layer | Current state |
| --- | --- |
| Backend | Express 5 + Node.js (CommonJS), MongoDB Atlas via Mongoose 9, REST API under `/api/v1` |
| Frontend | **Does not exist yet.** No `frontend/` folder, no React/Vite setup, no package.json for a client. |
| Auth | JWT bearer tokens (`jsonwebtoken`), bcryptjs hashing, role-based middleware, account-status check |
| Email | Nodemailer (configured through environment variables) |
| Security middleware | Helmet, CORS whitelist, express-mongo-sanitize, custom recursive XSS sanitizer, express-rate-limit (general + auth), centralized error handler |
| Real-time | Socket.IO is **listed in the project requirements but is not installed or implemented** |
| File uploads | Multer/Cloudinary **not installed or implemented**; model fields for images exist as strings |
| Database | Live MongoDB Atlas database `eventsphere` is reachable and contains real data (see §4). No database was modified during the audit. |

### Runtime observation

- Node `v26.13.1`, npm `11.20.0`.
- A read-only database inspection was executed successfully (`npm run inspect:db`, script added during this audit).

---

## 2. Existing Folder Structure

```
EventSphere/
├── backend/
│   ├── config/db.js
│   ├── controllers/        (12 controllers)
│   ├── middleware/         (auth, role, error, validation)
│   ├── models/             (13 Mongoose models)
│   ├── routes/             (12 route modules)
│   ├── scripts/seedAdmin.js
│   ├── utils/              (AppError, asyncHandler, generateToken, sendEmail)
│   ├── server.js
│   ├── package.json / package-lock.json
│   └── .env                (present, not committed, values not reproduced here)
└── (no frontend, no docs, no tests before this audit)
```

### Backend dependencies already installed

`bcryptjs`, `cookie-parser`, `cors`, `dotenv`, `express`, `express-mongo-sanitize`, `express-rate-limit`, `express-validator`, `helmet`, `jsonwebtoken`, `mongoose`, `morgan`, `nodemailer`, `xss`; dev: `nodemon`.

---

## 3. Official Aptech Requirements (from `MERN-EventSphere_Management.docx`)

The Word document defines this as an **Expo and Trade Show Management Platform** and requires:

1. **Authentication** — registration/login for Organizer, Exhibitor, Attendee; role differentiation including Admin/Organizer; forgot/reset password; encrypted password storage.
2. **Admin/Organizer dashboard** — expo CRUD (title, date, location, description, theme); booth allocation on floor plan; exhibitor registration/application review and booth assignment; schedule/session management with speaker, topic, location and updates; analytics and reports on attendee engagement, booth traffic and session popularity; real-time performance analytics.
3. **Exhibitor portal** — registration with company details, products/services, documents; profile/logo/description/contact updates; view floor plans and available booths; select/reserve booths; booth staff and showcased products; communication with organizers/admins and neighbouring exhibitors.
4. **Attendee interface** — event details, schedule, exhibitor list and floor plans; event/session/workshop registration; exhibitor search/filter by category, products or keywords; exhibitor profiles and booth locations; chat/email enquiries; bookmark sessions and receive reminders.
5. **General** — real-time updates for schedules, booth allocations and event changes; feedback mechanism.
6. **Non-functional** — 1–2 s response, scalability, hundreds of concurrent users, encryption of sensitive data, secure auth and authorization, privacy/user consent (GDPR-like), 99% uptime target, backups, intuitive responsive accessible UI, cross-browser/mobile support, logging/monitoring, unit/integration/E2E tests, security testing, user and developer documentation, and a complete video demonstration.

A student process guide (`Readme-Student Guide-eProject Process.txt`) additionally requires a final ZIP containing complete source code, documentation with login/database credentials, a database backup and other project files, named with Batch/Group/Project Title.

**Gap summary:** the backend covers parts of 1–4 and almost none of 5–6; the frontend, documentation, tests and submission materials do not exist yet.

---

## 4. Database Models and Relationships (verified against live data)

| Collection / Model | Existing records | Important fields actually present |
| --- | ---: | --- |
| `users` / User | 5 | `fullName, email, password(select:false), role, isActive, isEmailVerified, passwordResetToken, passwordResetExpires`; **extra stored fields not in schema:** `avatar, bio, lastLoginAt, marketingConsent, organization, phone, privacyPolicyAccepted, termsAccepted` |
| `expos` / Expo | 5 | title, description, category, venue, city, dates, deadline, bannerImage, organizer, status, isPublished |
| `exhibitorprofiles` / ExhibitorProfile | 1 | user (unique), companyName, description, industry, website, contactNumber, address, productsServices, logo |
| `expoapplications` / ExpoApplication | 1 | expo, exhibitor, company, boothRequirements, message, status, organizerResponse, reviewedAt; unique `(expo, exhibitor)` |
| `halls` / Hall | 3 | expo, hallName, hallCode, description, totalArea, maxBoothCapacity, status; unique `(expo, hallCode)` |
| `booths` / Booth | 2 | expo, hall, boothNumber, boothName, description, `size{width,length}`, area, price, `location{row,column}`, facilities, status, assignedExhibitor; unique `(hall, boothNumber)` |
| `boothreservations` / BoothReservation | 3 | expo, booth, exhibitor, message, status, reviewedBy, reviewedAt, rejectionReason |
| `floorplans` / FloorPlan | 1 | expo(unique), title, description, layoutImage, dimensions, status, publishedAt; **extra stored fields not in schema:** `zones` (0 entries), `canvasSettings{backgroundColor,gridSize,showGrid}` |
| `speakers` / Speaker | 1 | expo, fullName, designation, organization, email, bio, profileImage, expertise, status |
| `sessions` / Session | 1 | expo, title, description, topic, speaker, location, startTime, endTime, capacity, status |
| `sessionregistrations` / SessionRegistration | 1 | session, expo, attendee, status, registeredAt; unique `(session, attendee)` |
| `sessionbookmarks` / SessionBookmark | 0 | session, attendee, bookmarkedAt; unique `(session, attendee)` |
| `exporegistrations` / ExpoRegistration | 1 | expo, attendee, status, registeredAt; unique `(expo, attendee)` |

Role distribution: **Admin=1, Organizer=2, Exhibitor=1, Attendee=1**. All existing records must be preserved.

### Compatibility concerns

- `User` and `FloorPlan` schemas are **strict** and do not declare fields that already exist in the database. Any `save()` on those documents can silently drop the undeclared fields. These must be added to the schemas with safe defaults before further writes.
- `Booth.location` only has textual `row`/`column`; there are no stored visual `x/y` coordinates required for a real interactive floor plan. Safe, backward-compatible coordinate fields must be added with defaults derived from row/column where possible.
- Unique indexes exist for applications, registrations, booth numbers and hall codes. Reservation uniqueness is **not** enforced at schema level (concurrency risk).
- Session capacity is stored but **not** enforced atomically (concurrency risk).

---

## 5. Existing API Endpoints (verified from routes)

Base path: `/api/v1`

### Public
| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| GET | `/expos/search` | Search/filter expos |
| GET | `/halls/expo/:expoId` | Halls of an expo |
| GET | `/halls/:id` | Single hall |
| GET | `/booths/hall/:hallId` | Booths in a hall |
| GET | `/booths/:id` | Single booth |
| GET | `/floor-plans/expo/:expoId` | Floor plan (published publicly, own draft for organizer) |
| GET | `/speakers/expo/:expoId` | Speakers of an expo |
| GET | `/speakers/:id` | Single speaker |
| GET | `/sessions/expo/:expoId` | Sessions of an expo |
| GET | `/sessions/:id` | Single session |

### Auth
| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Registration (Admin explicitly blocked) |
| POST | `/auth/login` | Login, returns JWT + user |
| POST | `/auth/forgot-password` | Password reset email |
| POST | `/auth/reset-password/:token` | Reset password |
| GET | `/auth/test-organizer-access` | Role test (Organizer) |
| GET | `/auth/test-admin-access` | Role test (Admin) |

### Organizer
| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST / GET `/expos` | Create expo / my expos |
| GET / PUT / DELETE `/expos/:id` | Expo detail/update/delete |
| PATCH `/expos/:id/publish`, `/expos/:id/unpublish` | Publishing |
| POST / GET / PUT `/exhibitors/profile` | Exhibitor profile |
| POST `/exhibitors/apply/:expoId` | Apply to expo |
| GET `/exhibitors/my-applications` | Own applications |
| GET `/exhibitors/expo/:expoId/applications` | Applications for own expo |
| PATCH `/exhibitors/applications/:applicationId/review` | Approve/reject |
| POST / PUT / DELETE `/halls`, `/booths` | Hall/booth management |
| POST / PATCH / DELETE `/floor-plans/...` | Floor plan management |
| POST / PUT / DELETE `/speakers`, `/sessions` | Speaker/session management |

### Exhibitor
| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST `/booth-reservations/booth/:boothId` | Request booth |
| GET `/booth-reservations/my` | Own reservations |
| PATCH `/booth-reservations/:id/cancel` | Cancel reservation |

### Organizer (reservations)
| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET `/booth-reservations/expo/:expoId` | Expo reservations |
| PATCH `/booth-reservations/:id/review` | Approve/reject |

### Attendee
| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST `/expo-registrations/:expoId/register` | Register for expo |
| GET `/expo-registrations/my-registrations` | Own registrations |
| PATCH `/expo-registrations/:id/cancel` | Cancel |
| POST `/session-registrations/:sessionId/register` | Register for session |
| GET `/session-registrations/my-registrations` | Own session registrations |
| PATCH `/session-registrations/:id/cancel` | Cancel |
| POST `/session-bookmarks/:sessionId` | Bookmark |
| GET `/session-bookmarks/my-bookmarks` | Own bookmarks |
| DELETE `/session-bookmarks/:id` | Remove bookmark |

**Notably absent:** logout, current-user (`/me`), email verification/resend, any `/admin/*` endpoint, public expo detail by ID, featured/upcoming/public stats, public exhibitor directory/search, notifications, messaging, feedback/support, analytics/reports, uploads, Socket.IO, activity logs, system settings, session reminders, privacy/consent endpoints.

---

## 6. Completed Functionality (verified in source + DB)

- Secure registration with public role restriction, bcrypt hashing (12 rounds), duplicate-email protection.
- Login with active-account check and JWT issuance; password reset with hashed short-lived tokens and email delivery, including cleanup on email failure.
- JWT authentication middleware with token/db/status validation; role middleware; centralized error mapping for JWT/validation/cast/duplicate errors.
- Expo CRUD, publish/unpublish, search/filter, organizer ownership checks present in controller code.
- Exhibitor profile CRUD, expo applications with one-per-expo rule, organizer review workflow.
- Hall and booth CRUD with unique constraints.
- Booth reservation request/review/cancel workflows.
- Floor plan create/update/publish/delete with public access to published plans.
- Speaker and session CRUD, expo/session registration and bookmark workflows with duplicate protection.
- Global security middleware: Helmet, CORS whitelist, NoSQL injection sanitation, recursive XSS sanitation, rate limiting, safe production error responses.
- Admin seed script (idempotent, will not overwrite an existing admin).

---

## 7. Incomplete / Missing Functionality

### Backend
1. Admin APIs (users, role stats, all expos, reports, feedback/support management, activity logs, settings).
2. Public platform stats, featured/upcoming expos, public expo detail, public exhibitor directory and search.
3. Notifications (model, REST API, read/unread, real-time delivery, email triggers).
4. Messaging (conversations, messages, read receipts, authorization, real-time delivery).
5. Feedback and support tickets with admin/organizer management.
6. Analytics based on real MongoDB aggregations for all four roles.
7. Secure file uploads (avatar, logo, banner, products, documents).
8. Authenticated Socket.IO.
9. Session reminders with duplicate prevention.
10. Privacy/consent records, account deactivation/deletion request workflows.
11. Email verification and resend verification; logout/current-user endpoint.
12. Visual booth coordinates and floor plan zones exposed through APIs.
13. Automated tests and Postman collection.
14. Missing `dev`-friendly npm scripts and `/api/v1` route aggregation for new modules.

### Frontend
Everything: no React app, no routing, no auth context, no public site, no dashboards, no UI components, no API client, no environment template.

### Documentation / submission
All 16 required `docs/` files, README, `.env.example`, backup/seed instructions, screenshots folder, video checklist, Postman collection.

---

## 8. Security Issues and Risks

| Issue | Current state | Required action |
| --- | --- | --- |
| JWT strategy | Bearer token in response body; frontend does not exist yet. No server-side logout/revocation. | Document risk; implement client-side logout plus token-version validation; consider HttpOnly cookie compatibility. |
| Debug logging | `authController.forgotPassword` logs submitted email and user existence. | Remove temporary logs. |
| Ownership enforcement | Route-level role checks exist; controller-level ownership checks need full verification (deep audit in progress). | Verify/fix every resource access. |
| Concurrency | Booth reservation and session capacity are not atomic. | Use conditional atomic updates; use transactions if deployment supports them. |
| Upload security | No uploads yet. | Validate MIME, extension and size; store outside source; authorize access. |
| Real-time authorization | No Socket.IO yet. | Authenticate sockets with JWT and room-scope events. |
| Schema/data drift | Extra stored fields dropped by strict schemas. | Add fields with defaults before any save. |
| Error leakage | Development logs stack traces; production hides 5xx details. | Keep production behaviour; add structured activity logging. |
| Rate limiting | Auth and general limiters exist. | Keep; add upload/notification limits where needed. |
| **Critical runtime bug (found and fixed during audit)** | `express-mongo-sanitize@2.2.0` assigns to `req.query`, which is a getter-only property in Express 5 / Node 26. Every request returned HTTP 500 with `TypeError: Cannot set property query of #<IncomingMessage>`. | Replaced `app.use(mongoSanitize())` with an in-place sanitizer built on the library's exported `sanitize()` helper. Health check and public expo search now return HTTP 200 (verified). |

---

## 9. Frontend Requirements

React + Vite + JavaScript, React Router, Axios, Context API, Tailwind CSS, Lucide React, Recharts, Socket.IO client. Required: public landing page with real API statistics and exhibitions; auth pages; four distinct role dashboards with real data; interactive floor plans; responsive navigation; loading/empty/error states; environment-based API base URL; no secrets in frontend env.

---

## 10. Testing Requirements

Backend integration tests for auth/authorization, expo, hall, booth, applications, reservations, floor plans, speakers, sessions, expo/session registrations, bookmarks, admin APIs, notifications, messaging and analytics. Frontend build + browser smoke tests for landing, login, registration, role navigation, dashboards, forms and core workflows. Document any external-service limitations (e.g. SMTP credentials).

---

## 11. Official Submission Requirements

Final ZIP with complete source code, documentation containing login/DB credentials (placeholders in public docs; real values only in the local `.env` which must **not** be committed), database backup, project files, screenshots and video demonstration; ZIP named with Batch/Group/Project Title. Status reports every 7–10 days during development.

---

## Audit Verdict

The existing backend is a solid foundation and will be **extended, not rebuilt**. The largest gaps are the entire frontend, admin/platform APIs, real-time features (notifications/messaging), analytics, uploads, privacy features, tests and documentation. The live database contains real records (5 users, 5 expos, 3 halls, 2 booths, etc.) and must be preserved; schema extensions will be additive and backward compatible.

*A detailed controller-level finding list is maintained in `IMPLEMENTATION_PROGRESS.md` and will fold into the implementation plan as work proceeds.*
