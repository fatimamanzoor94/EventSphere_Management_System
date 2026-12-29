# Aptech Submission Index — EventSphere Management System

Use this index to assemble the final submission. Every listed item exists in this project folder.

---

## 1. Written documentation

| Item | File | Purpose |
| --- | --- | --- |
| Introduction / objectives / problem statement / hardware & software requirements | [SRS.md](SRS.md) | Section 1–2 (purpose, stakeholders) and Section 5 (constraints/assumptions) |
| Software Requirements Specification | [SRS.md](SRS.md) | Full functional and non-functional requirements with coverage evidence |
| User manual | [USER_GUIDE.md](USER_GUIDE.md) | Step-by-step usage for all roles and shared pages |
| Developer / installation guide | [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) | Architecture, configuration, running, testing, extension points |
| API reference | [API_REFERENCE.md](API_REFERENCE.md) | All REST endpoints and Socket.IO events |
| Test report | [TEST_REPORT.md](TEST_REPORT.md) | 12/12 automated tests, browser smoke tests, build verification |
| Demo video checklist | [VIDEO_CHECKLIST.md](VIDEO_CHECKLIST.md) | Shot list for the recorded demonstration |
| Project audit | [PROJECT_AUDIT.md](../PROJECT_AUDIT.md) | Initial audit of the pre-existing project |
| Implementation progress | [IMPLEMENTATION_PROGRESS.md](../IMPLEMENTATION_PROGRESS.md) | Verified phase-by-phase completion record |
| Setup instructions | [README.md](../README.md) | Quick start for markers |

---

## 2. Source code

| Item | Location |
| --- | --- |
| Backend (Express API) | `backend/` — controllers, models, routes, middleware, utils, scripts, tests |
| Frontend (React client) | `frontend/src/` — api, contexts, hooks, components, pages |
| Backend configuration template | `backend/.env.example` (no real secrets) |
| Frontend configuration template | `frontend/.env.example` |
| Postman collection | `postman/EventSphere.postman_collection.json` |
| Automated tests | `backend/tests/integration.test.js` |

---

## 3. Screenshots

Folder: `screenshots/` (real browser captures, 12 files)

- Public site: `01-home.png`, `02-expos.png`, `03-expo-detail-floorplan.png`
- Authentication: `06-login.png`
- Admin: `04-admin-overview.png`, `05-admin-reports.png`
- Organizer: `07-organizer-overview.png`, `08-organizer-floorplan.png`
- Exhibitor: `09-exhibitor-overview.png`, `10-exhibitor-profile.png`
- Attendee: `11-attendee-overview.png`, `12-attendee-explore.png`

---

## 4. Demo video

Follow [VIDEO_CHECKLIST.md](VIDEO_CHECKLIST.md), export MP4, and add it to the submission package. Placeholders:

- Video file name: `EventSphere_Demo.mp4`
- Duration target: 5–8 minutes
- Location: as instructed by the lab (not committed to source folder)

---

## 5. Final pre-submission checks

- [ ] `npm test` in `backend` shows **12/12 passed**.
- [ ] `npm run build` in `frontend` succeeds.
- [ ] `.env` files are **not** included (only `.env.example` templates).
- [ ] No JWT secrets, MongoDB URIs or SMTP passwords appear in any submitted file.
- [ ] Live `eventsphere` database was not reset or deleted.
- [ ] Screenshots folder contains all 12 images.
- [ ] Postman collection imports with `baseUrl` and `token` variables.
- [ ] Video recorded and named per checklist.
