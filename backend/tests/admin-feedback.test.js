const test = require("node:test");
const assert = require("node:assert/strict");

const Feedback = require("../models/Feedback");
const ActivityLog = require("../models/ActivityLog");
const { getAllFeedback, bulkReviewFeedback } = require("../controllers/feedbackController");

const makeRes = () => { const res = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(payload) { this.body = payload; return this; } }; return res; };
const makeReq = (overrides = {}) => ({ query: {}, body: {}, params: {}, user: { _id: "507f1f77bcf86cd799439011", role: "Admin" }, ...overrides });
const withMock = async (obj, key, impl, fn) => { const original = obj[key]; obj[key] = impl; try { return await fn(); } finally { obj[key] = original; } };

test("getAllFeedback rejects invalid filters", async () => {
    const cases = [
        { status: "Bad" },
        { rating: "9" },
        { expoId: "bad-id" },
        { from: "nope" },
        { to: "2026-99-99" },
        { from: "2026-02-02", to: "2026-01-01" }
    ];
    for (const query of cases) {
        const req = makeReq({ query });
        const res = makeRes();
        await getAllFeedback(req, res, (e) => { throw e; });
        assert.equal(res.statusCode, 400, "expected 400 for " + JSON.stringify(query));
    }
});

test("bulkReviewFeedback validates input and updates selected items", async () => {
    const item1 = { _id: "507f1f77bcf86cd799439021", status: "New", save: async function () { this.saved = true; } };
    const item2 = { _id: "507f1f77bcf86cd799439022", status: "Reviewed", save: async function () { this.saved = true; } };
    const logs = [];
    await withMock(Feedback, "find", () => ({ select: async () => [item1, item2] }), async () => {
        await withMock(ActivityLog, "create", async (entry) => { logs.push(entry); return entry; }, async () => {
            const req = makeReq({ body: { feedbackIds: [item1._id, item2._id, "507f1f77bcf86cd799439099"], status: "Reviewed", response: "Thanks" } });
            const res = makeRes();
            await bulkReviewFeedback(req, res, (e) => { throw e; });
            assert.equal(res.statusCode, 200);
            assert.equal(res.body.updated.length, 2); // item2 gets response update too
            assert.equal(res.body.errors.length, 1);
            assert.equal(item1.status, "Reviewed");
            assert.equal(item1.response, "Thanks");
            assert.equal(logs.length, 1);
        });
    });
});
