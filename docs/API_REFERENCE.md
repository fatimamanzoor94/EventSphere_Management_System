# EventSphere API Reference

**Base URL:** `http://localhost:5000/api/v1`
**Health check:** `GET /api/v1/health`
**Authentication:** send `Authorization: Bearer <token>` on protected endpoints. Tokens are returned by `POST /auth/login` and `POST /auth/register` in `{ success, token, user }`.

All responses use the shape `{ success: boolean, message?: string, ...data }`. Errors return an appropriate HTTP status (400/401/403/404/409/429/500) with `{ success:false, message }`.

Postman: import `postman/EventSphere.postman_collection.json`, set `baseUrl` and `token` variables, then follow the ordered folders.

---

## 1. Health & system

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | No | Service health and database status |
| GET | `/public/stats` | No | Live platform totals from MongoDB |

---

## 2. Authentication & account — `/auth`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | No | Register (Organizer/Exhibitor/Attendee); body `fullName, email, password, role, consent` |
| POST | `/auth/login` | No | Login; returns JWT and user |
| POST | `/auth/forgot-password` | No | Send password-reset link (generic response) |
| POST | `/auth/reset-password/:token` | No | Set a new password; invalidates old tokens |
| GET | `/auth/verify-email/:token` | No | Verify email address |
| POST | `/auth/resend-verification` | Bearer | Resend verification email |
| GET | `/auth/me` | Bearer | Current user profile (not throttled by login limiter) |
| POST | `/auth/logout` | Bearer | Increment `tokenVersion`, invalidate token |
| PUT | `/auth/profile` | Bearer | Update personal details |
| PUT | `/auth/consent` | Bearer | Update privacy/terms/marketing consent |
| GET | `/auth/consent-records` | Bearer | View consent history |
| POST | `/auth/account-request` | Bearer | Request data export or account deactivation |

---

## 3. Expos — `/expos`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/expos/search` | No | Search published expos |
| POST | `/expos` | Organizer | Create expo |
| GET | `/expos/my-expos` | Organizer | Current organizer's expos |
| GET | `/expos/:id` | Optional | Expo detail (safe fields for public) |
| PUT | `/expos/:id` | Organizer owner | Update expo |
| PATCH | `/expos/:id/publish` | Organizer owner | Publish expo |
| PATCH | `/expos/:id/unpublish` | Organizer owner | Return expo to draft |
| DELETE | `/expos/:id` | Organizer owner | Delete expo |

---

## 4. Venue: halls, booths, floor plans

### Halls — `/halls`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/halls` | Organizer | Add hall to owned expo |
| GET | `/halls/expo/:expoId` | Optional | Halls for an expo |
| GET | `/halls/:id` | Optional | Hall detail |
| PUT | `/halls/:id` | Organizer owner | Update hall |
| DELETE | `/halls/:id` | Organizer owner | Delete hall |

### Booths — `/booths`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/booths` | Organizer | Add booth (size, price, location, status) |
| GET | `/booths/hall/:hallId` | Optional | Booths in a hall |
| GET | `/booths/:id` | Optional | Booth detail |
| PUT | `/booths/:id` | Organizer owner | Update booth/status |
| DELETE | `/booths/:id` | Organizer owner | Delete booth |

### Floor plans — `/floor-plans`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/floor-plans/expo/:expoId` | Organizer owner | Create plan with zones, canvas settings, entrance |
| GET | `/floor-plans/expo/:expoId` | Organizer owner | Get plan for management |
| PATCH | `/floor-plans/:floorPlanId` | Organizer owner | Update plan/layout |
| PATCH | `/floor-plans/:floorPlanId/publish` | Organizer owner | Publish plan for attendees |
| DELETE | `/floor-plans/:floorPlanId` | Organizer owner | Delete plan |

---

## 5. Exhibitors — `/exhibitors`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/exhibitors/profile` | Exhibitor | Create company profile |
| GET | `/exhibitors/profile` | Exhibitor | Own company profile |
| PUT | `/exhibitors/profile` | Exhibitor | Update logo, description, products/services, staff |
| POST | `/exhibitors/apply/:expoId` | Exhibitor | Apply to a published expo |
| GET | `/exhibitors/my-applications` | Exhibitor | Own applications |
| GET | `/exhibitors/expo/:expoId/applications` | Organizer owner | Applications for owned expo |
| PATCH | `/exhibitors/applications/:applicationId/review` | Organizer owner | Approve/reject application |

---

## 6. Booth reservations — `/booth-reservations`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/booth-reservations/booth/:boothId` | Exhibitor | Reserve an available booth |
| GET | `/booth-reservations/my` | Exhibitor | Own reservations |
| GET | `/booth-reservations/expo/:expoId` | Organizer owner | Reservations for owned expo |
| PATCH | `/booth-reservations/:reservationId/review` | Organizer owner | Approve/reject reservation |
| PATCH | `/booth-reservations/:reservationId/cancel` | Exhibitor | Cancel reservation |

---

## 7. Speakers & sessions — `/speakers`, `/sessions`

Both resources follow the same pattern:

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/<resource>` | Organizer owner | Create speaker/session |
| GET | `/<resource>/expo/:expoId` | Optional | List for an expo |
| GET | `/<resource>/:id` | Optional | Detail |
| PUT | `/<resource>/:id` | Organizer owner | Update |
| DELETE | `/<resource>/:id` | Organizer owner | Delete |

---

## 8. Attendee registrations & bookmarks

### Expo registrations — `/expo-registrations`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/expo-registrations/:expoId/register` | Attendee | Register for expo |
| GET | `/expo-registrations/my-registrations` | Attendee | Own registrations |
| PATCH | `/expo-registrations/:registrationId/cancel` | Attendee | Cancel registration |

### Session registrations — `/session-registrations`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/session-registrations/:sessionId/register` | Attendee | Register for session (capacity/deadline checked) |
| GET | `/session-registrations/my-registrations` | Attendee | Own registrations |
| PATCH | `/session-registrations/:registrationId/cancel` | Attendee | Cancel registration |

### Session bookmarks — `/session-bookmarks`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/session-bookmarks/:sessionId` | Attendee | Bookmark session |
| GET | `/session-bookmarks/my-bookmarks` | Attendee | Own bookmarks |
| DELETE | `/session-bookmarks/:bookmarkId` | Attendee | Remove bookmark |

---

## 9. Public discovery — `/public`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/public/expos/featured` | No | Featured published expos |
| GET | `/public/expos/upcoming?limit=20` | No | Upcoming published expos |
| GET | `/public/expos/:id` | No | Published expo detail with halls/booths/sessions/speakers |
| GET | `/public/exhibitors?search=&category=` | No | Approved exhibitor directory (no emails) |
| GET | `/public/exhibitors/:id` | No | Approved exhibitor profile |
| GET | `/public/expos/:expoId/map` | No | Published floor plan + active halls + booths |

---

## 10. Notifications, messaging, feedback, support

### Notifications — `/notifications`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/notifications?page=1&limit=15` | Bearer | Paginated notifications |
| GET | `/notifications/unread-count` | Bearer | Unread count |
| PATCH | `/notifications/read-all` | Bearer | Mark all read |
| PATCH | `/notifications/:id/read` | Bearer | Mark one read |
| DELETE | `/notifications/:id` | Bearer | Delete notification |

### Messaging — `/messaging`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/messaging/participants?limit=100` | Bearer | Safe directory (`fullName role organization` only) |
| GET | `/messaging/conversations` | Bearer | Own conversations |
| POST | `/messaging/conversations` | Bearer | Start conversation (`participantId`, optional `expoId`) |
| GET | `/messaging/conversations/:conversationId/messages` | Bearer | Thread messages |
| POST | `/messaging/conversations/:conversationId/messages` | Bearer | Send message (emits Socket.IO event) |
| PATCH | `/messaging/conversations/:conversationId/read` | Bearer | Mark thread read |

### Feedback — `/feedback`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/feedback` | Optional | Submit rating/comment |
| GET | `/feedback?limit=50` | Admin | List feedback |
| PATCH | `/feedback/:id/review` | Admin | Mark reviewed/archived |

### Support — `/support`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/support` | Bearer | Open ticket |
| GET | `/support/mine` | Bearer | Own tickets |
| GET | `/support/:id` | Bearer | Ticket detail (owner or admin) |
| POST | `/support/:id/responses` | Bearer | Reply (owner or admin) |
| GET | `/support` | Admin | All tickets |
| PATCH | `/support/:id/status` | Admin | Update status |

---

## 11. Analytics & admin

### Analytics — `/analytics` (all from real MongoDB aggregations)
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/analytics/my` | Bearer | Role-aware personal statistics |
| GET | `/analytics/organizer` | Organizer | Organizer portfolio analytics |
| GET | `/analytics/exhibitor` | Exhibitor | Application/reservation analytics |
| GET | `/analytics/attendee` | Attendee | Registration/bookmark analytics |
| GET | `/analytics/admin` | Admin | Platform-wide statistics |

### Admin — `/admin`
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/admin/dashboard` | Admin | Admin dashboard summary |
| GET | `/admin/users?page=1&limit=15` | Admin | Paginated users |
| GET | `/admin/users/:id` | Admin | User detail |
| PATCH | `/admin/users/:id` | Admin | Update status/role |
| GET | `/admin/expos?limit=50` | Admin | All expos |
| PATCH | `/admin/expos/:id/status` | Admin | Publish/unpublish |
| GET | `/admin/activity-logs?page=1&limit=30` | Admin | Audit log |
| GET | `/admin/report` | Admin | Generated platform report |

---

## 12. Uploads — `/uploads`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/uploads/image` | Bearer | Multipart `file` (jpeg/png/webp/gif), served at `/uploads/images/<name>` |
| POST | `/uploads/document` | Bearer | Multipart `file` (pdf/doc/docx), served at `/uploads/documents/<name>` |

Uploaded filenames are randomized and extension-checked. Public exposure is limited to the static `/uploads` directory.

---

## 13. Socket.IO events

Client connects to `VITE_SOCKET_URL` with `auth: { token }`. Server joins `user:<id>` and expo rooms.

| Event | Direction | Payload |
| --- | --- | --- |
| `notification:new` | Server → client | Notification object |
| `message:new` | Server → client | Message object |
| `expo:updated` | Server → client | Expo id/status |
| `booth:updated` | Server → client | Booth id/status |
