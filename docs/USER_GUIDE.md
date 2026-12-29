# EventSphere User Guide

This guide explains how to use each area of the application. Start at `http://localhost:5173` after both servers are running (see the root `README.md`).

---

## 1. First visit

1. **Home** shows live platform figures (published expos, exhibitors, sessions, booths) and featured published expos.
2. **Explore expos** (`/expos`) supports search/filter by title, category, city and date. Only published expos are listed.
3. Open an expo to see details, the agenda, speakers and the **interactive floor plan**. Click a booth to see its number, hall, size, price and availability. Use `+`/`−` and drag to zoom/pan the map.
4. **Exhibitor directory** (`/exhibitors`) lists approved companies; open a profile for products, contact information and booth location.

---

## 2. Create an account and sign in

1. Choose **Create an account**, enter your name, email, password and role (Organizer, Exhibitor or Attendee), and accept the privacy policy and terms.
2. Open the verification link in the confirmation email if SMTP is configured. Verification can also be resent from **Profile & privacy**.
3. Sign in at `/login`. You are taken to the dashboard for your role.
4. Use **Forgot password?** to request a reset link. Reset links are single-use and invalidate older tokens.

Your JWT is stored in browser `localStorage` under `eventsphere_token`. **Log out** clears it and invalidates it on the server.

---

## 3. Admin workspace

Use the left navigation or query-param tabs.

| Section | What you can do |
| --- | --- |
| Overview | View live totals, users by role, monthly registrations, top expos, expo statuses and recent activity |
| Users | Search/paginate users, open details, deactivate an account |
| Expos | Review all expos, publish/cancel, open the public view |
| Activity log | Filter and page through audited platform actions |
| Reports | Refresh the platform report generated from MongoDB aggregations |
| Feedback | See average rating, review submissions and mark them reviewed/archived |
| Help & support | View all tickets, reply and move them through Open → In Progress → Resolved/Closed |

---

## 4. Organizer workspace

| Section | What you can do |
| --- | --- |
| Overview | Live counts for your expos, booths, applications, occupancy and popular sessions |
| My expos | Create, edit, publish/unpublish and delete your expos; open the public view |
| Halls & booths | Select one of your expos, add halls and booths, set size, price, location and status |
| Floor plans | Create/update a plan, draw zones and halls, publish it, then use the interactive preview |
| Applications | Review exhibitor applications for a selected expo; approve or reject with a response |
| Reservations | Approve/reject booth requests or cancel reservations |
| Speakers & sessions | Add speakers and sessions with topic, time, location and capacity |

An organizer can only modify their own expos. Attempts on another organizer's resources return HTTP 403.

---

## 5. Exhibitor workspace

| Section | What you can do |
| --- | --- |
| Overview | Application, reservation, profile-completeness and message counts |
| Company profile | Add/change logo, company name, industry, website, phone, address, description, products/services and staff |
| My applications | Apply to a published upcoming expo and track Pending/Approved/Rejected |
| Booth reservations | Request an available booth and track organizer decisions |
| Exhibitor directory | Browse other approved exhibitors and their assigned booths |

Use **Messages** to contact organizers or other exhibitors, and **Help & support** for assistance.

---

## 6. Attendee workspace

| Section | What you can do |
| --- | --- |
| Overview | Registration, bookmark and upcoming-session counts |
| My registrations | See expo and session registrations; cancel active ones |
| Bookmarks | Review saved sessions, register directly or remove a bookmark |
| Explore expo | Pick an upcoming expo, view its agenda, register or bookmark sessions |
| Give feedback | Rate the platform or a specific expo and write a comment |

Session reminders are created for registered sessions and delivered as notifications when due.

---

## 7. Shared account pages

- **Notifications** (`/dashboard/notifications`): filter All/Unread/Read, mark one or all as read, delete; new notifications appear instantly via Socket.IO.
- **Messages** (`/dashboard/messages`): start a conversation from the safe member directory, read threads, unread badges and send messages. Delivery is live.
- **Help & support** (`/dashboard/support`): open a ticket, reply, and track status. Admins see every ticket.
- **Profile & privacy** (`/profile`): update personal details, view consent history, toggle privacy policy/terms/marketing consent, and request data export or deactivation.

---

## 8. Responsive use and accessibility

- The dashboard sidebar collapses into an **Open menu** button on small screens.
- Forms use visible labels, required-field indicators and inline validation messages.
- Modals can be dismissed, destructive actions require a second confirmation, and status colours are paired with text labels.

---

## 9. Frequently asked questions

**Why don't I see an expo?** Only published expos are public. Ask an organizer to publish it.

**Why can't I register after the deadline?** Registration is blocked when an expo or session deadline has passed or capacity is full.

**Why didn't I receive an email?** SMTP credentials may not be configured in this environment. Notifications still appear in the in-app notification centre.

**Can I change my role or email?** No. Contact an administrator through Help & support; changing identity fields is deliberately restricted.
