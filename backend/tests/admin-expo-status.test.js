const test = require("node:test");
const assert = require("node:assert/strict");

const Expo = require("../models/Expo");
const ActivityLog = require("../models/ActivityLog");
const Notification = require("../models/Notification");
const { updateExpoStatus, EXPO_STATUS_TRANSITIONS } = require("../controllers/adminController");

const EXPO_ID = "507f1f77bcf86cd799439021";

const makeRes = () => {
    const res = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(payload) { this.body = payload; return this; } };
    return res;
};
const makeReq = (overrides = {}) => ({ params: { id: EXPO_ID }, body: {}, user: { _id: "507f1f77bcf86cd799439011", role: "Admin", fullName: "Admin User" }, ...overrides });
const withMock = async (obj, key, impl, fn) => { const original = obj[key]; obj[key] = impl; try { return await fn(); } finally { obj[key] = original; } };

const mockExpo = (status) => ({
    _id: EXPO_ID,
    title: "Test Expo",
    status,
    isPublished: status === "Published",
    organizer: { _id: "507f1f77bcf86cd799439031", fullName: "Org User", email: "org@example.com" },
    save: async function () { this.saved = true; return this; },
    populate: async function () { return this; }
});

test("expo status transition map matches approved admin rules", () => {
    assert.deepEqual(EXPO_STATUS_TRANSITIONS.Draft, ["Published", "Cancelled"]);
    assert.deepEqual(EXPO_STATUS_TRANSITIONS.Published, ["Draft", "Cancelled", "Completed"]);
    assert.deepEqual(EXPO_STATUS_TRANSITIONS.Cancelled, ["Draft"]);
    assert.deepEqual(EXPO_STATUS_TRANSITIONS.Completed, []);
});

test("updateExpoStatus rejects invalid target status", async () => {
    const req = makeReq({ body: { status: "Archived" } });
    const res = makeRes();
    await updateExpoStatus(req, res, (e) => { throw e; });
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /invalid expo status/i);
});

test("updateExpoStatus rejects invalid transition and does not save", async () => {
    const expo = mockExpo("Completed");
    await withMock(Expo, "findById", () => ({ populate: async () => expo }), async () => {
        const req = makeReq({ body: { status: "Published", reason: "reopen" } });
        const res = makeRes();
        await updateExpoStatus(req, res, (e) => { throw e; });
        assert.equal(res.statusCode, 400);
        assert.match(res.body.message, /cannot change expo status/i);
        assert.equal(expo.saved, undefined);
    });
});

test("updateExpoStatus allows valid transition, logs reason, and notifies organizer", async () => {
    const expo = mockExpo("Draft");
    const logs = [];
    const notifications = [];
    await withMock(Expo, "findById", () => ({ populate: async () => expo }), async () => {
        await withMock(ActivityLog, "create", async (entry) => { logs.push(entry); return entry; }, async () => {
            await withMock(Notification, "countDocuments", async () => 0, async () => {
                await withMock(Notification, "findOneAndUpdate", async () => null, async () => {
                    await withMock(Notification, "create", async (entry) => { notifications.push(entry); return entry; }, async () => {
                        const req = makeReq({ body: { status: "Published", reason: "Looks good" } });
                        const res = makeRes();
                        await updateExpoStatus(req, res, (e) => { throw e; });

                        assert.equal(res.statusCode, 200);
                        assert.equal(res.body.success, true);
                        assert.equal(expo.status, "Published");
                        assert.equal(expo.isPublished, true);
                        assert.equal(expo.saved, true);
                        assert.equal(logs.length, 1);
                        assert.match(logs[0].description, /Draft to Published/);
                        assert.match(logs[0].description, /Looks good/);
                        assert.equal(logs[0].metadata.beforeStatus, "Draft");
                        assert.equal(logs[0].metadata.afterStatus, "Published");
                        assert.ok(notifications.length >= 1);
                        assert.match(notifications[0].message, /Reason: Looks good/);
                    });
                });
            });
        });
    });
});
