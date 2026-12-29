# EventSphere Test Report

**Date:** 2026-11-27
**Environment:** Windows, Node.js 26, MongoDB Atlas (`eventsphere` live DB preserved, `eventsphere_test` isolated test DB), Chromium browser.

---

## 1. Test strategy

| Level | Method | Scope |
| --- | --- | --- |
| Automated integration | `node:test` (`npm test`) against isolated API on port 5001 | 12 end-to-end flows covering auth, roles, ownership, workflows, real-time, analytics, admin and token invalidation |
| Manual browser smoke | Browser automation against live API (5000) and test API (5001) | Every public page, all four dashboards, every tab, all shared account pages, console and network checks |
| Build verification | `npm run build` | Production bundle compiles without errors |
| Database inspection | `npm run inspect:db` (read-only) | Verified live data preserved and counts accurate |

**Safety:** Tests never used the production `eventsphere` database. `NODE_ENV=test` disables email delivery. No record was deleted and no password was overwritten.

---

## 2. Automated integration tests — 12 / 12 passed

Command sequence (two terminals):

```powershell
cd backend
npm run test:setup     # isolated test users, once
npm run server:test    # terminal A: port 5001
npm test               # terminal B
```

Result:

```
✔ public health and platform statistics use real data (868.69ms)
✔ registration, login and role authorization work (7866.84ms)
✔ organizer can build a complete expo (2007.13ms)
✔ cross-organizer ownership is rejected (383.72ms)
✔ exhibitor application and booth reservation workflow (2370.81ms)
✔ attendee registration, bookmark and reminder workflow (1809.73ms)
✔ messaging delivers notifications and enforces participants (996.40ms)
✔ feedback and support tickets are managed by admin (1112.98ms)
✔ analytics return real data for every role (1088.17ms)
✔ public discovery exposes published expo details and floor plans (1017.68ms)
✔ admin can manage users, expos and review activity logs (1004.29ms)
✔ logout invalidates previously issued tokens (304.12ms)

tests 12 | pass 12 | fail 0 | duration_ms 21002.45
```

What each test proves:

1. **Health/statistics** — endpoints respond and figures come from MongoDB, not fixtures.
2. **Auth/roles** — registration, login, `/auth/me` and role middleware behave correctly.
3. **Organizer workflow** — create expo, hall, booth, floor plan, speaker and session through REST.
4. **Ownership** — another organizer cannot modify an expo (HTTP 403).
5. **Exhibitor workflow** — apply to an expo, get approved, reserve a booth.
6. **Attendee workflow** — expo/session registration, bookmark, reminder creation.
7. **Messaging** — conversation, message, notification creation and participant enforcement.
8. **Feedback/support** — submit, list, review and respond.
9. **Analytics** — real aggregates for admin, organizer, exhibitor and attendee.
10. **Public discovery** — published expo detail, exhibitor directory and public map.
11. **Admin** — user management, expo status changes and activity logs.
12. **Logout** — previously issued token is rejected after logout.

Test-only accounts used (isolated DB only): `admin.test@eventsphere.local` / `TestAdmin@123`; `organizer.01978296@example.test`, `exhibitor.01978296@example.test`, `attendee.01978296@example.test` / `TestPass@123`.

---

## 3. Browser smoke test — manual, verified

### Public site (live API, port 5000, `http://127.0.0.1:5173`)

| Page | Result | Notes |
| --- | --- | --- |
| `/` | Pass | Live stats: 4 published expos, 1 exhibitor, 1 session, 2 booths; featured cards render |
| `/expos` | Pass | 4 expos found; search/filter UI present; only published expos listed |
| `/expos/:id` | Pass | Detail, agenda, speakers and interactive SVG floor plan render; booth colors and legend visible |
| `/exhibitors` | Pass | Approved directory loads with no email addresses exposed |
| `/about`, `/contact` | Pass | Static pages render; feedback form present |
| Unknown route | Pass | 404/not-found fallback renders |

A 403 console error was found on expo detail because the page called the organizer-only `/floor-plans/expo/:id` endpoint. Fixed by adding published-plan metadata to `/public/expos/:expoId/map` and consuming that endpoint instead. Re-test: HTTP 200 and no console errors.

### Dashboards (test API, port 5001, `http://127.0.0.1:5174`)

| Role | Tabs/pages verified | Result |
| --- | --- | --- |
| Admin | overview, users, expos, activity, reports, feedback, notifications, messages, support, profile | Pass — live chart data (17 users, 4 expos, 4 booths, revenue $4,500); pagination and activity log render |
| Organizer | overview, expos, venue, floorplans, applications, reservations, sessions, shared pages | Pass — expo selection loads interactive plan; console clean |
| Exhibitor | overview, profile, applications, reservations, directory, shared pages | Pass — company profile and directory show real records |
| Attendee | overview, registrations, bookmarks, explore, feedback, shared pages | Pass — registration/bookmark lists and browse UI render |

No JavaScript console errors were observed during the final sweep. All navigation links resolved to valid routes and tokens were retained across tab changes.

### Defects found and fixed during smoke testing

| Issue | Fix |
| --- | --- |
| `ReferenceError: initials is not defined` in `Ui.jsx` | Imported `initials` from `utils` |
| CORS blocked requests from dev origins | Expanded server CORS allowlist (localhost/127.0.0.1 ports 3000/5173/5174) |
| Session lost on rapid navigation (`/auth/me` 429) | Selective auth rate limiter; `/auth/me` excluded from login limiter |
| Token cleared on network/rate-limit errors | `AuthContext` clears token only on HTTP 401 |
| 403 on public expo floor plan | Added public map endpoint with published plan metadata |
| Real reminder bug in session registration | Fixed in `sessionRegistrationController.js` |

---

## 4. Build verification

```
> npm run build
✓ 2307 modules transformed.
dist/index.html                   0.64 kB │ gzip: 0.36 kB
dist/assets/index-D_ikNHOz.css   41.02 kB │ gzip: 7.22 kB
dist/assets/index-Cs69l5du.js   893.97 kB │ gzip: 246.61 kB
✓ built in 17.91s
```

One non-fatal Vite warning remains: chunks larger than 500 kB. This is expected with Recharts in a single bundle and does not affect functionality.

Backend syntax check: all 78 JavaScript files parsed successfully with `node --check`.

---

## 5. Known limitations / not defects

- SMTP and Cloudinary credentials are not configured in this environment; emails are skipped/degrade gracefully and uploads use local disk storage. Both are documented as deployment steps.
- `npm install` reports upstream deprecation/audit warnings (recharts, esbuild, 4 vulnerabilities). No forced upgrade was applied to avoid breaking the verified stack.
- The automated suite is a backend integration suite; browser verification is manual and documented above with screenshots.

---

## 6. Screenshots

Captured from real browser sessions into `screenshots/`:

1. `01-home.png` — public home with live stats
2. `02-expos.png` — expo listing
3. `03-expo-detail-floorplan.png` — expo detail with interactive floor plan
4. `04-admin-overview.png` — admin analytics
5. `05-admin-reports.png` — admin reports
6. `06-login.png` — sign-in page
7. `07-organizer-overview.png` — organizer dashboard
8. `08-organizer-floorplan.png` — organizer floor-plan editor
9. `09-exhibitor-overview.png` — exhibitor dashboard
10. `10-exhibitor-profile.png` — company profile
11. `11-attendee-overview.png` — attendee dashboard
12. `12-attendee-explore.png` — attendee expo browser
