/**
 * EventSphere backend integration tests.
 *
 * These tests run against a dedicated instance started by
 * `npm run server:test` (port 5001, database `eventsphere_test`).
 * Production data is never modified.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
require("dotenv").config();

const User = require("../models/User");
const ConsentRecord = require("../models/ConsentRecord");
const ActivityLog = require("../models/ActivityLog");

const rawMongoUri = process.env.MONGO_URI || "";
const testMongoUri = rawMongoUri.replace(
    /(\/\/[^/]+\/)([^?]*)/,
    "$1eventsphere_test"
);

const BASE = process.env.TEST_BASE_URL || "http://localhost:5001/api/v1";
const PASSWORD = "TestPass@123";

const state = {
    tokens: {},
    users: {},
    expoId: null,
    hallId: null,
    boothId: null,
    floorPlanId: null,
    speakerId: null,
    sessionId: null,
    applicationId: null,
    reservationId: null,
    registrationId: null,
    ticketId: null,
    conversationId: null
};

const suffix = Date.now().toString().slice(-8);

// Remove only the users this suite created. The live database is never used.
test.after(async () => {
    const ids = Object.values(state.users)
        .map((user) => user.id)
        .filter(Boolean);

    if (!ids.length || !testMongoUri || !/_test/.test(testMongoUri)) {
        return;
    }

    await mongoose.connect(testMongoUri);

    await User.deleteMany({ _id: { $in: ids } });
    await ConsentRecord.deleteMany({ user: { $in: ids } });
    await ActivityLog.deleteMany({ entityId: { $in: ids.map(String) } });

    await mongoose.disconnect();
});

const iso = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

async function markVerified(email) {
    const shouldConnect = mongoose.connection.readyState === 0;

    if (shouldConnect) {
        await mongoose.connect(testMongoUri);
    }

    try {
        const result = await User.updateOne(
            { email: String(email).toLowerCase() },
            { $set: { isEmailVerified: true } }
        );
        assert.equal(result.matchedCount, 1, `fixture missing: ${email}`);
    } finally {
        if (shouldConnect) {
            await mongoose.disconnect();
        }
    }
}

async function api(path, { method = "GET", token, body } = {}) {
    const headers = {};

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${BASE}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
    });

    const text = await response.text();
    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = { raw: text };
    }

    return { status: response.status, data };
}

// ============================================================
test("public health and platform statistics use real data", async () => {
    const health = await api("/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.success, true);

    const stats = await api("/public/stats");
    assert.equal(stats.status, 200);
    assert.equal(stats.data.success, true);
    assert.equal(typeof stats.data.stats.publishedExpos, "number");

    const featured = await api("/public/expos/featured?limit=3");
    assert.equal(featured.status, 200);
    assert.ok(Array.isArray(featured.data.expos));
});

// ============================================================
test("registration, login and role authorization work", async () => {
    const roles = [
        ["organizer", "Organizer"],
        ["exhibitor", "Exhibitor"],
        ["attendee", "Attendee"],
        ["otherOrganizer", "Organizer"]
    ];

    for (const [key, role] of roles) {
        const email = `${key}.${suffix}@example.test`;
        const result = await api("/auth/register", {
            method: "POST",
            body: {
                fullName: `${key} Tester`,
                email,
                password: PASSWORD,
                role,
                privacyPolicyAccepted: true,
                termsAccepted: true
            }
        });
        assert.equal(result.status, 201, `${key} registration: ${JSON.stringify(result.data)}`);
        state.users[key] = { email, role, id: result.data.user.id };

        await markVerified(email);
        const login = await api("/auth/login", {
            method: "POST",
            body: { email, password: PASSWORD }
        });
        assert.equal(login.status, 200, `${key} login failed`);
        state.tokens[key] = login.data.token;
    }

    const adminLogin = await api("/auth/login", {
        method: "POST",
        body: {
            email: "admin.test@eventsphere.local",
            password: "TestAdmin@123"
        }
    });
    assert.equal(adminLogin.status, 200, "admin login failed");
    state.tokens.admin = adminLogin.data.token;

    const me = await api("/auth/me", { token: state.tokens.attendee });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.role, "Attendee");

    const forbidden = await api("/admin/users", { token: state.tokens.attendee });
    assert.equal(forbidden.status, 403);
});

// ============================================================
test("organizer can build a complete expo", async () => {
    const expo = await api("/expos", {
        method: "POST",
        token: state.tokens.organizer,
        body: {
            title: `Integration Expo ${suffix}`,
            description: "An expo created by automated integration tests.",
            category: "Technology",
            venue: "Test Convention Centre",
            city: "Test City",
            startDate: iso(60),
            endDate: iso(63),
            registrationDeadline: iso(30)
        }
    });
    assert.equal(expo.status, 201, JSON.stringify(expo.data));
    state.expoId = expo.data.expo._id;

    const hall = await api("/halls", {
        method: "POST",
        token: state.tokens.organizer,
        body: {
            expo: state.expoId,
            hallName: "Main Hall",
            hallCode: "H1",
            description: "Primary exhibition hall",
            totalArea: 1000,
            maxBoothCapacity: 10,
            layout: { x: 0, y: 0, width: 400, height: 300 }
        }
    });
    assert.equal(hall.status, 201, JSON.stringify(hall.data));
    state.hallId = hall.data.hall._id;

    const booth = await api("/booths", {
        method: "POST",
        token: state.tokens.organizer,
        body: {
            expo: state.expoId,
            hall: state.hallId,
            boothNumber: "A-01",
            boothName: "Premium Corner",
            description: "Corner booth",
            size: { width: 3, length: 3 },
            price: 1500,
            location: { row: "A", column: "1" },
            position: { x: 40, y: 60 },
            layout: { width: 90, height: 90, shape: "rect" },
            facilities: ["WiFi", "Power"]
        }
    });
    assert.equal(booth.status, 201, JSON.stringify(booth.data));
    state.boothId = booth.data.booth._id;

    const floorPlan = await api(`/floor-plans/expo/${state.expoId}`, {
        method: "POST",
        token: state.tokens.organizer,
        body: {
            title: "Main Floor Plan",
            description: "Interactive map",
            dimensions: { width: 800, height: 600 },
            zones: [{ name: "Entrance", x: 0, y: 0, width: 100, height: 100 }],
            canvasSettings: { backgroundColor: "#ffffff", gridSize: 20, showGrid: true }
        }
    });
    assert.equal(floorPlan.status, 201, JSON.stringify(floorPlan.data));
    state.floorPlanId = floorPlan.data.floorPlan._id;

    const publishPlan = await api(`/floor-plans/${state.floorPlanId}/publish`, {
        method: "PATCH",
        token: state.tokens.organizer
    });
    assert.equal(publishPlan.status, 200, JSON.stringify(publishPlan.data));

    const speaker = await api("/speakers", {
        method: "POST",
        token: state.tokens.organizer,
        body: {
            expo: state.expoId,
            fullName: "Test Speaker",
            designation: "Engineer",
            organization: "Test Org",
            email: `speaker.${suffix}@example.test`,
            bio: "Speaker for integration tests",
            expertise: ["MERN"],
            status: "Active"
        }
    });
    assert.equal(speaker.status, 201, JSON.stringify(speaker.data));
    state.speakerId = speaker.data.speaker._id;

    const session = await api("/sessions", {
        method: "POST",
        token: state.tokens.organizer,
        body: {
            expo: state.expoId,
            title: "Test Session",
            description: "A session for integration tests",
            topic: "Testing",
            speaker: state.speakerId,
            location: "Room 1",
            startTime: iso(61),
            endTime: iso(62),
            capacity: 25,
            status: "Scheduled"
        }
    });
    assert.equal(session.status, 201, JSON.stringify(session.data));
    state.sessionId = session.data.session._id;

    const published = await api(`/expos/${state.expoId}/publish`, {
        method: "PATCH",
        token: state.tokens.organizer
    });
    assert.equal(published.status, 200, JSON.stringify(published.data));
    assert.equal(published.data.expo.isPublished, true);
});

// ============================================================
test("cross-organizer ownership is rejected", async () => {
    const result = await api(`/halls/${state.hallId}`, {
        method: "PUT",
        token: state.tokens.otherOrganizer,
        body: { hallName: "Unauthorized rename" }
    });
    assert.equal(result.status, 403, JSON.stringify(result.data));

    const boothResult = await api(`/booths/${state.boothId}`, {
        method: "PUT",
        token: state.tokens.otherOrganizer,
        body: { boothName: "Unauthorized rename" }
    });
    assert.equal(boothResult.status, 403, JSON.stringify(boothResult.data));
});

// ============================================================
test("exhibitor application and booth reservation workflow", async () => {
    const profile = await api("/exhibitors/profile", {
        method: "POST",
        token: state.tokens.exhibitor,
        body: {
            companyName: "Integration Exhibitor",
            description: "Testing company",
            industry: "Technology",
            website: "https://example.test",
            contactNumber: "03001234567",
            address: "Test Address",
            productsServices: ["Testing tools"],
            keywords: ["qa", "mern"],
            boothStaff: [{ name: "Staff One", role: "Sales" }],
            documents: []
        }
    });
    assert.equal(profile.status, 201, JSON.stringify(profile.data));

    const application = await api(`/exhibitors/apply/${state.expoId}`, {
        method: "POST",
        token: state.tokens.exhibitor,
        body: { boothRequirements: "Power and WiFi", message: "Please approve." }
    });
    assert.equal(application.status, 201, JSON.stringify(application.data));
    state.applicationId = application.data.application._id;

    const review = await api(`/exhibitors/applications/${state.applicationId}/review`, {
        method: "PATCH",
        token: state.tokens.organizer,
        body: { status: "Approved", organizerResponse: "Approved for testing." }
    });
    assert.equal(review.status, 200, JSON.stringify(review.data));

    const reservation = await api(`/booth-reservations/booth/${state.boothId}`, {
        method: "POST",
        token: state.tokens.exhibitor,
        body: { message: "Requesting this booth." }
    });
    assert.equal(reservation.status, 201, JSON.stringify(reservation.data));
    state.reservationId = reservation.data.reservation._id;

    const approved = await api(`/booth-reservations/${state.reservationId}/review`, {
        method: "PATCH",
        token: state.tokens.organizer,
        body: { status: "Approved" }
    });
    assert.equal(approved.status, 200, JSON.stringify(approved.data));

    const notifications = await api("/notifications", {
        token: state.tokens.exhibitor
    });
    assert.equal(notifications.status, 200);
    assert.ok(notifications.data.total >= 1);
    assert.ok(
        notifications.data.notifications.some(
            (item) => item.type === "ReservationApproved"
        )
    );
});

// ============================================================
test("attendee registration, bookmark and reminder workflow", async () => {
    const expoReg = await api(`/expo-registrations/${state.expoId}/register`, {
        method: "POST",
        token: state.tokens.attendee
    });
    assert.equal(expoReg.status, 201, JSON.stringify(expoReg.data));

    const sessionReg = await api(`/session-registrations/${state.sessionId}/register`, {
        method: "POST",
        token: state.tokens.attendee
    });
    assert.equal(sessionReg.status, 201, JSON.stringify(sessionReg.data));
    state.registrationId = sessionReg.data.registration._id;

    const duplicate = await api(`/session-registrations/${state.sessionId}/register`, {
        method: "POST",
        token: state.tokens.attendee
    });
    assert.equal(duplicate.status, 409);

    const bookmark = await api(`/session-bookmarks/${state.sessionId}`, {
        method: "POST",
        token: state.tokens.attendee
    });
    assert.equal(bookmark.status, 201, JSON.stringify(bookmark.data));

    const bookmarks = await api("/session-bookmarks/my-bookmarks", {
        token: state.tokens.attendee
    });
    assert.equal(bookmarks.status, 200);
    assert.equal(bookmarks.data.totalBookmarks, 1);

    const reminderStatus = await api("/notifications/unread-count", {
        token: state.tokens.attendee
    });
    assert.equal(reminderStatus.status, 200);
    assert.ok(reminderStatus.data.count >= 2);
});

// ============================================================
test("messaging delivers notifications and enforces participants", async () => {
    const conversation = await api("/messaging/conversations", {
        method: "POST",
        token: state.tokens.attendee,
        body: {
            participantId: state.users.organizer.id,
            expo: state.expoId,
            subject: "Question about the expo"
        }
    });
    assert.equal(conversation.status, 201, JSON.stringify(conversation.data));
    state.conversationId = conversation.data.conversation._id;

    const message = await api(
        `/messaging/conversations/${state.conversationId}/messages`,
        {
            method: "POST",
            token: state.tokens.attendee,
            body: { body: "Hello, is the venue accessible?" }
        }
    );
    assert.equal(message.status, 201, JSON.stringify(message.data));

    const outsider = await api(
        `/messaging/conversations/${state.conversationId}/messages`,
        {
            method: "GET",
            token: state.tokens.otherOrganizer
        }
    );
    assert.equal(outsider.status, 404);

    const messages = await api(
        `/messaging/conversations/${state.conversationId}/messages`,
        { token: state.tokens.organizer }
    );
    assert.equal(messages.status, 200);
    assert.equal(messages.data.total, 1);
});

// ============================================================
test("feedback and support tickets are managed by admin", async () => {
    const feedback = await api("/feedback", {
        method: "POST",
        token: state.tokens.attendee,
        body: { rating: 5, comment: "Great platform.", expo: state.expoId }
    });
    assert.equal(feedback.status, 201, JSON.stringify(feedback.data));

    const ticket = await api("/support", {
        method: "POST",
        token: state.tokens.attendee,
        body: {
            subject: "Need help",
            description: "I cannot find my ticket.",
            category: "Account",
            priority: "High"
        }
    });
    assert.equal(ticket.status, 201, JSON.stringify(ticket.data));
    state.ticketId = ticket.data.ticket._id;

    const adminTickets = await api("/support", { token: state.tokens.admin });
    assert.equal(adminTickets.status, 200);
    assert.ok(adminTickets.data.tickets.length >= 1);

    const response = await api(`/support/${state.ticketId}/responses`, {
        method: "POST",
        token: state.tokens.admin,
        body: { message: "We are looking into it." }
    });
    assert.equal(response.status, 200, JSON.stringify(response.data));

    const feedbackList = await api("/feedback", { token: state.tokens.admin });
    assert.equal(feedbackList.status, 200);
    assert.ok(feedbackList.data.total >= 1);
});

// ============================================================
test("analytics return real data for every role", async () => {
    for (const role of ["admin", "organizer", "exhibitor", "attendee"]) {
        const result = await api("/analytics/my", { token: state.tokens[role] });
        assert.equal(result.status, 200, `${role} analytics failed`);
        assert.equal(result.data.success, true);
        assert.ok(result.data.analytics && typeof result.data.analytics === "object");
    }

    const organizer = await api("/analytics/organizer", {
        token: state.tokens.organizer
    });
    assert.equal(organizer.status, 200);
    assert.equal(organizer.data.analytics.totalExpos, 1);
    assert.equal(organizer.data.analytics.approvedReservations, 1);

    const admin = await api("/analytics/admin", { token: state.tokens.admin });
    assert.equal(admin.status, 200);
    assert.ok(admin.data.analytics.usersByRole.length >= 4);
});

// ============================================================
test("public discovery exposes published expo details and floor plans", async () => {
    const detail = await api(`/public/expos/${state.expoId}`);
    assert.equal(detail.status, 200, JSON.stringify(detail.data));
    assert.equal(detail.data.summary.booths, 1);

    const directory = await api("/public/exhibitors?search=Integration");
    assert.equal(directory.status, 200);
    assert.ok(directory.data.total >= 1);

    const map = await api(`/public/expos/${state.expoId}/map`);
    assert.equal(map.status, 200);
    assert.equal(map.data.halls.length, 1);
    assert.equal(map.data.booths.length, 1);

    const floorPlan = await api(`/floor-plans/expo/${state.expoId}`);
    assert.equal(floorPlan.status, 200);
    assert.equal(floorPlan.data.floorPlan.status, "Published");
});

// ============================================================
test("admin can manage users, expos and review activity logs", async () => {
    const dashboard = await api("/admin/dashboard", { token: state.tokens.admin });
    assert.equal(dashboard.status, 200);
    assert.ok(dashboard.data.dashboard.totalUsers >= 5);

    const users = await api("/admin/users?role=Attendee", {
        token: state.tokens.admin
    });
    assert.equal(users.status, 200);
    assert.ok(users.data.total >= 1);

    const report = await api("/admin/report", { token: state.tokens.admin });
    assert.equal(report.status, 200);
    assert.ok(report.data.report.exposByStatus);

    const logs = await api("/admin/activity-logs", { token: state.tokens.admin });
    assert.equal(logs.status, 200);
    assert.ok(logs.data.total >= 5);
});

// ============================================================
test("logout invalidates previously issued tokens", async () => {
    const logout = await api("/auth/logout", {
        method: "POST",
        token: state.tokens.otherOrganizer
    });
    assert.equal(logout.status, 200, JSON.stringify(logout.data));

    const me = await api("/auth/me", { token: state.tokens.otherOrganizer });
    assert.equal(me.status, 401);
});
