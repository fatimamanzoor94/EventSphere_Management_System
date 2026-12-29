# EventSphere Management System

A complete MERN-stack expo and trade-show management platform built for the Aptech eProject specification. Organizers publish expos and design interactive floor plans, exhibitors apply and reserve booths, attendees register for events and sessions, and administrators moderate the platform. All dashboards and analytics read **live MongoDB data**; notifications and messages are delivered in real time over authenticated Socket.IO connections.

---

## 1. Project structure

```
EventSphere/
├── backend/                     Express 5 + Mongoose 9 REST API
│   ├── controllers/             Business logic (20 modules)
│   ├── models/                  21 Mongoose models
│   ├── routes/                  20 route modules mounted under /api/v1
│   ├── middleware/              JWT auth, role checks, validation, errors
│   ├── utils/                   email, uploads, sockets, notifications, reminders
│   ├── scripts/                 DB inspector, test setup, isolated test server
│   ├── tests/integration.test.js 12 end-to-end tests
│   ├── .env.example             Configuration template (no real secrets)
│   └── server.js
├── frontend/                    React 18 + Vite 5 + Tailwind CSS
│   └── src/
│       ├── api/                 Axios client and token handling
│       ├── context/             Auth, toast, Socket.IO providers
│       ├── components/          Layouts, UI kit, interactive floor-plan canvas
│       └── pages/               Public site, auth pages, four role workspaces
├── docs/                        SRS, user/developer guides, API reference, test report, video checklist
├── postman/                     Ready-to-import API collection
├── screenshots/                 Real browser screenshots of every major screen
├── PROJECT_AUDIT.md             Initial architecture and requirements audit
└── IMPLEMENTATION_PROGRESS.md   Phase-by-phase verified progress
```

---

## 2. Quick start

### Prerequisites

- Node.js 18+ (verified on Node 26) and npm
- MongoDB Atlas connection string (or a local MongoDB instance)
- Optional SMTP account for email delivery

### Backend

```powershell
cd backend
npm install
copy .env.example .env      # then fill in real values locally
npm run dev                 # http://localhost:5000/api/v1
```

Health check: `http://localhost:5000/api/v1/health`

### Frontend

```powershell
cd frontend
npm install
copy .env.example .env      # VITE_API_URL and VITE_SOCKET_URL
npm run dev                 # http://localhost:5173
```

Production build: `npm run build` (output in `frontend/dist`).

> The existing `backend/.env` and the live `eventsphere` database were preserved during development. No password, record or collection was overwritten or deleted.

---

## 3. Roles and workspaces

| Role | Workspace highlights |
| --- | --- |
| **Admin** | Platform analytics, user management, expo moderation, activity log, report, feedback review, all support tickets |
| **Organizer** | Expo CRUD and publishing, halls, booths, interactive floor plans, applications, reservations, speakers, sessions |
| **Exhibitor** | Company profile and logo upload, applications, booth reservations, exhibitor directory |
| **Attendee** | Expo/session registrations, bookmarks, explore agenda, feedback, session reminders |

Shared account pages: notifications, direct messaging, help & support, profile and privacy preferences.

Public site: home with live statistics, expo search, expo details with interactive floor plan, exhibitor directory and profiles, about, contact and feedback.

---

## 4. Verification

```powershell
# Backend integration suite (isolated eventsphere_test database; production untouched)
cd backend
npm run test:setup            # once, creates test-only admin
npm run server:test           # separate terminal, port 5001
npm test                      # 12/12 tests pass

# Production build
cd ../frontend
npm run build
```

Browser smoke testing was performed against both the live API (port 5000) and the isolated test API (port 5001). Every public page, all four dashboards, every dashboard tab and all shared account pages were opened and checked for console errors. See `docs/TEST_REPORT.md` for the exact results and `screenshots/` for the captured images.

---

## 5. Documentation

- [Software Requirements Specification](docs/SRS.md)
- [User Guide](docs/USER_GUIDE.md)
- [Developer Guide](docs/DEVELOPER_GUIDE.md)
- [API Reference](docs/API_REFERENCE.md)
- [Test Report](docs/TEST_REPORT.md)
- [Demo Video Checklist](docs/VIDEO_CHECKLIST.md)
- [Submission Index](docs/SUBMISSION_INDEX.md)
- [Implementation Progress](IMPLEMENTATION_PROGRESS.md)

Postman: import `postman/EventSphere.postman_collection.json`, set the `baseUrl` and `token` variables, then run the requests in order.

---

## 6. Security and privacy notes

- Passwords are hashed with bcrypt; JWT bearer tokens are returned in JSON responses and stored only in the browser's `localStorage`.
- Logout and password reset increment a server-side `tokenVersion`, invalidating previously issued tokens.
- Role middleware protects every privileged endpoint; ownership is verified for organizer resources.
- Input is sanitized for NoSQL operators and XSS. CORS allows only configured origins. General and credential-specific rate limits are applied.
- Public endpoints expose only published data and never return emails or private contact details.
- Consent records, privacy preferences and account export/deactivation requests are stored and auditable.
- SMTP and external credentials are intentionally left as placeholders in `.env.example`; email delivery degrades gracefully when unconfigured.

---

## 7. Known limitations

- The frontend bundle emits Vite's standard chunk-size warning (Recharts and the UI kit are the largest contributors). It does not affect functionality.
- `npm install` reports deprecation/audit warnings for upstream packages; no forced upgrade was applied because it could break the working stack.
- Direct file uploads are stored under `backend/uploads` and served from `/uploads`; moving them to a CDN requires deployment-specific configuration.
- Automated browser tests are manual smoke tests documented in `TEST_REPORT.md`; the automated suite is the 12-test backend integration suite.
