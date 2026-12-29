const test = require("node:test");
const assert = require("node:assert/strict");

const User = require("../models/User");
const ActivityLog = require("../models/ActivityLog");
const Notification = require("../models/Notification");
const { getUsers, updateUser, bulkUpdateUsers } = require("../controllers/adminController");

const makeRes = () => {
    const res = {
        statusCode: 200,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.body = payload; return this; }
    };
    return res;
};

const makeReq = (overrides = {}) => ({
    query: {},
    params: {},
    body: {},
    user: { _id: "admin-1", role: "Admin", fullName: "Admin User" },
    ...overrides
});

const withMock = async (obj, key, impl, fn) => {
    const original = obj[key];
    obj[key] = impl;
    try {
        return await fn();
    } finally {
        obj[key] = original;
    }
};

test("getUsers returns paginated users and whitelists query params", async () => {
    let capturedFilter;
    let capturedSort;
    let capturedSkip;
    let capturedLimit;

    const users = [{ _id: "u1", fullName: "A" }];
    const select = () => ({ sort: (sort) => { capturedSort = sort; return { skip: (s) => { capturedSkip = s; return { limit: (l) => { capturedLimit = l; return Promise.resolve(users); } }; } }; } });

    await withMock(User, "find", (filter) => { capturedFilter = filter; return { select }; }, async () => {
        await withMock(User, "countDocuments", async () => 21, async () => {
            const req = makeReq({ query: { page: "2", limit: "10", role: "Organizer", isActive: "true", verified: "false", search: "ali", sort: "name", from: "2026-01-01", to: "2026-01-31" } });
            const res = makeRes();
            await getUsers(req, res, (e) => { throw e; });

            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.total, 21);
            assert.deepEqual(res.body.pagination, { currentPage: 2, limit: 10, totalPages: 3, hasNextPage: true, hasPreviousPage: true });
            assert.equal(capturedFilter.role, "Organizer");
            assert.equal(capturedFilter.isActive, true);
            assert.equal(capturedFilter.isEmailVerified, false);
            assert.ok(capturedFilter.createdAt.$gte instanceof Date);
            assert.ok(capturedFilter.createdAt.$lte instanceof Date);
            assert.equal(capturedFilter.$or.length, 2);
            assert.deepEqual(capturedSort, { fullName: 1, createdAt: -1 });
            assert.equal(capturedSkip, 10);
            assert.equal(capturedLimit, 10);
        });
    });
});

test("getUsers rejects invalid filter values", async () => {
    const cases = [
        { role: "Owner" },
        { isActive: "maybe" },
        { verified: "nope" },
        { sort: "password" },
        { from: "not-a-date" },
        { to: "2026-99-99" },
        { from: "2026-02-02", to: "2026-01-01" }
    ];

    for (const query of cases) {
        const req = makeReq({ query });
        const res = makeRes();
        await getUsers(req, res, (e) => { throw e; });
        assert.equal(res.statusCode, 400, "expected 400 for " + JSON.stringify(query));
        assert.equal(res.body.success, false);
    }
});

test("updateUser blocks admin from changing own account", async () => {
    const req = makeReq({ params: { id: "507f1f77bcf86cd799439011" }, user: { _id: "507f1f77bcf86cd799439011", role: "Admin", fullName: "Admin User" }, body: { isActive: false } });
    const res = makeRes();
    await updateUser(req, res, (e) => { throw e; });
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /own account/i);
});

test("updateUser blocks deactivating the last active admin", async () => {
    const target = {
        _id: "507f1f77bcf86cd799439012",
        fullName: "Other Admin",
        email: "other@example.com",
        role: "Admin",
        isActive: true,
        tokenVersion: 0,
        save: async function () { this.saved = true; }
    };

    await withMock(User, "findById", (id) => {
        if (String(id) === "507f1f77bcf86cd799439012") return { select: async () => target };
        return { select: async () => target };
    }, async () => {
        await withMock(User, "countDocuments", async () => 0, async () => {
            const req = makeReq({ params: { id: "507f1f77bcf86cd799439012" }, body: { isActive: false, reason: "cleanup" } });
            const res = makeRes();
            await updateUser(req, res, (e) => { throw e; });
            assert.equal(res.statusCode, 400);
            assert.match(res.body.message, /last active admin/i);
            assert.equal(target.saved, undefined);
        });
    });
});

test("updateUser blocks demoting the last active admin", async () => {
    const target = {
        _id: "507f1f77bcf86cd799439012",
        fullName: "Other Admin",
        email: "other@example.com",
        role: "Admin",
        isActive: true,
        tokenVersion: 0,
        save: async function () { this.saved = true; }
    };

    await withMock(User, "findById", () => ({ select: async () => target }), async () => {
        await withMock(User, "countDocuments", async () => 0, async () => {
            const req = makeReq({ params: { id: "507f1f77bcf86cd799439012" }, body: { role: "Organizer" } });
            const res = makeRes();
            await updateUser(req, res, (e) => { throw e; });
            assert.equal(res.statusCode, 400);
            assert.match(res.body.message, /last active admin cannot be demoted/i);
            assert.equal(target.saved, undefined);
        });
    });
});

test("bulkUpdateUsers deactivates selected users, skips self/last admin, and logs reason", async () => {
    const adminSelf = { _id: "507f1f77bcf86cd799439011", fullName: "Me", email: "me@example.com", role: "Admin", isActive: true, tokenVersion: 0, save: async function () { this.saved = true; } };
    const adminOther = { _id: "507f1f77bcf86cd799439012", fullName: "Other Admin", email: "oa@example.com", role: "Admin", isActive: true, tokenVersion: 0, save: async function () { this.saved = true; this.isActive = false; this.tokenVersion += 1; } };
    const attendee = { _id: "507f1f77bcf86cd799439013", fullName: "Att", email: "a@example.com", role: "Attendee", isActive: true, tokenVersion: 2, save: async function () { this.saved = true; this.isActive = false; this.tokenVersion += 1; } };
    const logs = [];

    await withMock(User, "find", () => ({ select: async () => [adminSelf, adminOther, attendee] }), async () => {
        await withMock(User, "countDocuments", async () => 2, async () => {
            await withMock(ActivityLog, "create", async (entry) => { logs.push(entry); return entry; }, async () => {
                await withMock(Notification, "countDocuments", async () => 0, async () => {
                await withMock(Notification, "findOneAndUpdate", async () => null, async () => {
                await withMock(Notification, "create", async () => ({}), async () => {
                const req = makeReq({ user: { _id: "507f1f77bcf86cd799439011", role: "Admin", fullName: "Admin User" }, body: { action: "deactivate", userIds: ["507f1f77bcf86cd799439011", "507f1f77bcf86cd799439012", "507f1f77bcf86cd799439013", "507f1f77bcf86cd799439099"], reason: "policy violation" } });
                const res = makeRes();
                await bulkUpdateUsers(req, res, (e) => { throw e; });

                assert.equal(res.statusCode, 200);
                assert.deepEqual(res.body.updated.map((x) => x.id).sort(), ["507f1f77bcf86cd799439012", "507f1f77bcf86cd799439013"]);
                assert.ok(res.body.skipped.some((x) => x.id === "507f1f77bcf86cd799439011"));
                assert.ok(res.body.errors.some((x) => x.id === "507f1f77bcf86cd799439099"));
                assert.equal(adminSelf.saved, undefined);
                assert.equal(attendee.tokenVersion, 4);
                assert.ok(logs.some((l) => l.description.includes("policy violation")));
                assert.ok(logs.every((l) => l.action === "USER_UPDATED"));
                });
                });
                });
            });
        });
    });
});
