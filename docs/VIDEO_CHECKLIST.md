# EventSphere Demo Video Checklist

Use this checklist to record a 5–8 minute demonstration for the Aptech submission. Record at 1280×720 or higher, in Chromium, with both servers running (`backend` on 5000, `frontend` on 5173).

---

## 0. Preparation (before recording)

- [ ] Backend running; `http://localhost:5000/api/v1/health` returns `success: true`.
- [ ] Frontend running at `http://localhost:5173`.
- [ ] Use the preserved live database or a seeded demo dataset — do **not** reset or delete data on camera.
- [ ] Clear browser storage and start logged out so registration/login can be shown.
- [ ] Hide any real credentials, `.env` contents and personal data from the recording.

---

## 1. Introduction (0:00 – 0:45)

- [ ] Show the home page and say the project name: **EventSphere Management System**.
- [ ] Point out live platform statistics (expos, exhibitors, sessions, booths).
- [ ] Briefly state the four roles: Admin, Organizer, Exhibitor, Attendee.
- [ ] Show the project structure or README for 3–5 seconds (tech stack: MERN + Socket.IO).

---

## 2. Public discovery (0:45 – 1:45)

- [ ] Navigate to **Explore expos** and demonstrate search/filter.
- [ ] Open an expo detail page.
- [ ] Show the **interactive floor plan**: legend, booth colours, zoom controls.
- [ ] Click a booth and show the detail popover.
- [ ] Show the sessions/agenda and speakers sections.
- [ ] Navigate to the **Exhibitor directory** and open one profile.
- [ ] Point out that no email addresses are shown publicly.

---

## 3. Registration, login and real-time shell (1:45 – 2:30)

- [ ] Open the registration page; show role selection and consent checkboxes.
- [ ] Log in as a demo user.
- [ ] Show the dashboard shell: sidebar nav, notification badge, messages, support, profile.
- [ ] Open **Notifications** and show an item; optionally trigger one from another account to show the live Socket.IO update.

---

## 4. Organizer workspace (2:30 – 3:45)

- [ ] Log in as Organizer (or switch account).
- [ ] Overview: show live charts and counts.
- [ ] **My expos**: show an existing expo and its Draft/Published state.
- [ ] **Halls & booths**: show the expo selector and booth inventory.
- [ ] **Floor plans**: select the expo, show the interactive plan editor with zones and published state.
- [ ] **Applications**: show an application and approve/reject on the demo dataset.
- [ ] **Reservations** and **Speakers & sessions**: show the lists and one action.
- [ ] Mention ownership: an organizer can only manage their own expos.

---

## 5. Exhibitor workspace (3:45 – 4:40)

- [ ] Log in as Exhibitor.
- [ ] **Company profile**: show logo, description, products/services and contact fields.
- [ ] **My applications**: show application status.
- [ ] **Booth reservations**: show a requested booth and its status.
- [ ] **Exhibitor directory**: show other approved companies.
- [ ] Open **Messages** and send a message to an organizer; show it appear in the thread.

---

## 6. Attendee workspace (4:40 – 5:30)

- [ ] Log in as Attendee.
- [ ] **Explore expo**: pick an upcoming expo and show its agenda.
- [ ] Register for a session (or show an existing registration).
- [ ] Bookmark a session and show it under **Bookmarks**.
- [ ] **Give feedback**: submit a rating/comment (demo data).
- [ ] Show **My registrations** with the new record.

---

## 7. Admin workspace (5:30 – 6:40)

- [ ] Log in as Admin.
- [ ] Overview: show users by role, monthly registrations, top expos, expo statuses, recent activity.
- [ ] **Users**: search/paginate and open details (do not change a real password).
- [ ] **Expos**: show moderation controls.
- [ ] **Reports** and **Feedback**: show live generated report and review a submission.
- [ ] **Help & support**: show ticket queue and a reply (demo ticket).

---

## 8. Security, privacy and tests (6:40 – 7:30)

- [ ] Open **Profile & privacy**: show consent toggles, consent history and account-request options.
- [ ] Log out; confirm the token is cleared and the login page appears.
- [ ] Show the terminal running `npm test` and the **12/12 passed** summary (can be a recorded clip/screenshot).
- [ ] Show `npm run build` succeeding (screenshot is fine).
- [ ] Briefly mention: bcrypt + JWT, role/ownership checks, sanitized input, rate limits, real-time sockets.

---

## 9. Closing (7:30 – 7:50)

- [ ] Return to the home page.
- [ ] State what was demonstrated and reference the docs/screenshots folder.
- [ ] End recording.

---

## Post-production

- [ ] Trim dead time and long API waits.
- [ ] Add a short title card and role labels when switching accounts.
- [ ] Export as MP4 and place it in the submission folder specified by the lab instructor.
- [ ] Keep the raw recording until grades are released.
