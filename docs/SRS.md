# Software Requirements Specification (SRS)

**Project:** EventSphere Management System
**Source:** Official Aptech eProject brief `MERN-EventSphere_Management.docx`
**Status:** Implemented and verified on 2026-11-27

---

## 1. Purpose

EventSphere replaces manual expo processes with one platform for organizers, exhibitors, attendees and administrators: account management, expo and booth planning, exhibitor applications, session scheduling, registrations, messaging, real-time notifications, feedback and analytics.

---

## 2. Stakeholders and roles

| Actor | Responsibility in the system |
| --- | --- |
| Admin | Platform-wide moderation, user management, reports, feedback and support queues |
| Organizer | Owns expos, venue layout, booth inventory, applications, reservations and agenda |
| Exhibitor | Maintains company profile, applies to expos, reserves booths, messages members |
| Attendee | Discovers expos, registers for events/sessions, bookmarks, gives feedback |
| Public visitor | Browses published expos and approved exhibitor profiles without an account |

---

## 3. Functional requirements coverage

| # | Requirement (abridged from brief) | Implementation | Evidence |
| --- | --- | --- | --- |
| FR-1 | Registration/login with role differentiation; Admin/Organizer, Exhibitor, Attendee | `/auth/register`, `/auth/login`, `/auth/me`, role middleware, four dashboards | Integration test "registration, login and role authorization work" |
| FR-2 | Forgot/reset password, encrypted storage | Token-based reset flow, bcrypt hashing, generic responses, tokenVersion invalidation | Integration test "logout invalidates previously issued tokens" |
| FR-3 | Expo CRUD: title, dates, location, description, theme | Organizer `My expos` panel and Admin expo moderation | Integration test "organizer can build a complete expo" |
| FR-4 | Allocate booth spaces on a floor plan | Halls, booths, floor-plan zones/canvas, SVG canvas with zoom and booth details | Browser smoke test of public and organizer floor plans |
| FR-5 | View exhibitor registrations/applications; approve or reject | Organizer applications panel, atomic review, notifications | Integration test "exhibitor application and booth reservation workflow" |
| FR-6 | Assign booth spaces and manage booth details | Reservation review, booth status transitions, assigned exhibitor | Integration test above |
| FR-7 | Schedule management: sessions, speakers, topics, locations, updates | Organizer `Speakers & sessions` panel, public agenda | Integration test "organizer can build a complete expo" |
| FR-8 | Analytics and reporting on engagement, booth traffic, session popularity | Mongo aggregates behind `/analytics/*`, `/admin/report`, Recharts dashboards | Integration test "analytics return real data for every role" |
| FR-9 | Exhibitor registration with company details, products/services, documents | Exhibitor profile panel, logo/document uploads | Integration test workflow + browser smoke test |
| FR-10 | Update profile, logo, description, contact | `PUT /exhibitors/profile`, `POST /uploads/image` | Browser smoke test of exhibitor profile |
| FR-11 | View available booths on floor plans and reserve | Public map endpoint and exhibitor reservation panel | Browser smoke test + integration test |
| FR-12 | Booth products/services and staff information | ExhibitorProfile `productsServices`, `boothStaff`; reservation message | Integration test payloads |
| FR-13 | Communication with organizers/admins and other exhibitors | Messaging conversations, participants directory, Socket.IO `message:new`, support tickets | Integration test "messaging delivers notifications and enforces participants" |
| FR-14 | Attendee event details, schedule, exhibitor list, floor plans | Public expo detail, exhibitor directory, interactive map | Browser smoke test |
| FR-15 | Register for expos and sessions | Expo/session registration APIs and attendee panels | Integration test "attendee registration, bookmark and reminder workflow" |
| FR-16 | Exhibitor search/filter by category, products, keywords | Public directory with search and category filters | Browser smoke test |
| FR-17 | Bookmark sessions and receive reminders | Bookmark API, reminder scheduler, notifications | Integration test above |
| FR-18 | Real-time updates for schedules, allocations and event changes | Authenticated Socket.IO rooms (`user:<id>`, `expo:<id>`) with notification/message events | Verified in browser console and integration flows |
| FR-19 | Feedback mechanism | Public feedback form, admin review, average rating in statistics | Integration test "feedback and support tickets are managed by admin" |
| FR-20 | Support mechanism | Support tickets with responses and status workflow | Integration test above |

---

## 4. Non-functional requirements coverage

| Area | Requirement | Implementation |
| --- | --- | --- |
| Performance | 1–2 s interactions | MongoDB indexes, aggregate queries, 20 s client timeout; real requests observed at ~100–800 ms |
| Scalability | Growing users/data | Stateless JWT auth, indexed collections, room-scoped sockets, pagination on all lists |
| Security | Encryption, auth, authorization | bcrypt, JWT, HTTPS-ready cookie/CORS settings, Helmet, role/ownership checks, sanitized input, rate limits |
| Privacy | Consent and data control | `ConsentRecord`, privacy preferences, account export/deactivation request workflow, no public emails |
| Reliability | Uptime and backups | Graceful email degradation, centralized error handling, database hosted on MongoDB Atlas (provider backups) |
| Usability | Intuitive, responsive, accessible | Tailwind responsive layouts, consistent dashboard shell, labelled form controls, keyboard-friendly modals |
| Compatibility | Cross-browser/mobile | Standard React/Vite output; tested in Chromium; responsive breakpoints at `sm`, `md`, `lg` |
| Monitoring | Logging and activity | Morgan HTTP logs, `ActivityLog` collection, admin activity panel |
| Testing | Unit/integration/E2E | 12 automated end-to-end backend tests plus documented browser smoke test |
| Documentation | User/developer docs and video | This SRS, user/developer guides, API reference, test report, video checklist and screenshots |

---

## 5. Constraints and assumptions

- The pre-existing `eventsphere` database and its data are preserved; schema changes are additive only.
- SMTP and external media credentials are deployment-specific and remain placeholders in `.env.example`.
- Email delivery is disabled in `NODE_ENV=test` so tests never send mail.
- Analytics are computed from MongoDB documents; no mock or hard-coded chart data is used.
