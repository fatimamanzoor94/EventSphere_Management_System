const test = require("node:test");
const assert = require("node:assert/strict");

const { getReport } = require("../controllers/adminController");

const makeRes = () => { const res = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(payload) { this.body = payload; return this; } }; return res; };
const makeReq = (overrides = {}) => ({ query: {}, user: { _id: "507f1f77bcf86cd799439011", role: "Admin" }, ...overrides });

test("getReport rejects invalid date range and expoId", async () => {
    const cases = [
        { from: "bad-date" },
        { to: "2026-99-99" },
        { from: "2026-02-02", to: "2026-01-01" },
        { expoId: "not-an-id" }
    ];
    for (const query of cases) {
        const req = makeReq({ query });
        const res = makeRes();
        await getReport(req, res, (e) => { throw e; });
        assert.equal(res.statusCode, 400, "expected 400 for " + JSON.stringify(query));
        assert.equal(res.body.success, false);
    }
});
