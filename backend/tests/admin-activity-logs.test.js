const test = require("node:test");
const assert = require("node:assert/strict");

const ActivityLog = require("../models/ActivityLog");
const User = require("../models/User");
const {
    getActivityLogs,
    getActivityLogActions,
    getActivityLogEntityTypes,
    exportActivityLogs
} = require("../controllers/adminController");

const makeRes = () => { const res = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(payload) { this.body = payload; return this; } }; return res; };
const makeReq = (overrides = {}) => ({ query: {}, user: { _id: "507f1f77bcf86cd799439011", role: "Admin" }, ...overrides });
const withMock = async (obj, key, impl, fn) => { const original = obj[key]; obj[key] = impl; try { return await fn(); } finally { obj[key] = original; } };

test("getActivityLogs validates filters and returns paginated logs", async () => {
    let capturedFilter;
    let capturedLimit;
    const logs = [{ _id: "l1", action: "USER_LOGIN" }];
    const chain = {
        populate: () => chain,
        sort: () => chain,
        skip: () => chain,
        limit: (n) => { capturedLimit = n; return Promise.resolve(logs); }
    };
    await withMock(ActivityLog, "find", (filter) => { capturedFilter = filter; return chain; }, async () => {
        await withMock(ActivityLog, "countDocuments", async () => 1, async () => {
            const req = makeReq({ query: { page: "1", limit: "20", action: "USER_LOGIN", entityType: "User", from: "2026-01-01", to: "2026-01-31" } });
            const res = makeRes();
            await getActivityLogs(req, res, (e) => { throw e; });
            assert.equal(res.statusCode, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.total, 1);
            assert.equal(capturedFilter.action, "USER_LOGIN");
            assert.equal(capturedFilter.entityType, "User");
            assert.ok(capturedFilter.createdAt.$gte instanceof Date);
            assert.equal(capturedLimit, 20);
            assert.deepEqual(res.body.logs, logs);
        });
    });
});

test("getActivityLogs rejects invalid filters", async () => {
    const cases = [
        { action: "DROP TABLE" },
        { entityType: "User;bad" },
        { actorId: "not-an-id" },
        { from: "nope" },
        { to: "2026-99-99" },
        { from: "2026-02-02", to: "2026-01-01" }
    ];
    for (const query of cases) {
        const req = makeReq({ query });
        const res = makeRes();
        await getActivityLogs(req, res, (e) => { throw e; });
        assert.equal(res.statusCode, 400, "expected 400 for " + JSON.stringify(query));
    }
});

test("getActivityLogs resolves actor name filter to user ids", async () => {
    let capturedFilter;
    const chain = { populate: () => chain, sort: () => chain, skip: () => chain, limit: async () => [] };
    await withMock(User, "find", () => ({ select: () => ({ limit: async () => [{ _id: "507f1f77bcf86cd799439011" }] }) }), async () => {
        await withMock(ActivityLog, "find", (filter) => { capturedFilter = filter; return chain; }, async () => {
            await withMock(ActivityLog, "countDocuments", async () => 0, async () => {
                const req = makeReq({ query: { actor: "Admin" } });
                const res = makeRes();
                await getActivityLogs(req, res, (e) => { throw e; });
                assert.equal(res.statusCode, 200);
                assert.deepEqual(capturedFilter.actor, { $in: ["507f1f77bcf86cd799439011"] });
            });
        });
    });
});

test("getActivityLogs rejects invalid pagination and caps page size at 100", async () => {
    for (const query of [
        { page: "0" },
        { page: "-1" },
        { page: "abc" },
        { page: "1.5" },
        { limit: "0" },
        { limit: "-5" },
        { limit: "abc" }
    ]) {
        const res = makeRes();
        await getActivityLogs(makeReq({ query }), res, (e) => { throw e; });
        assert.equal(res.statusCode, 400, "expected 400 for " + JSON.stringify(query));
    }

    let capturedLimit;
    let capturedSkip;
    const chain = {
        populate: () => chain,
        sort: () => chain,
        skip: (n) => { capturedSkip = n; return chain; },
        limit: async (n) => { capturedLimit = n; return []; }
    };
    await withMock(ActivityLog, "find", () => chain, async () => {
        await withMock(ActivityLog, "countDocuments", async () => 0, async () => {
            const res = makeRes();
            await getActivityLogs(makeReq({ query: { page: "3", limit: "1000" } }), res, (e) => { throw e; });
            assert.equal(res.statusCode, 200);
            assert.equal(capturedLimit, 100);
            assert.equal(capturedSkip, 200);
            assert.equal(res.body.pagination.limit, 100);
        });
    });
});

test("activity log option endpoints return sorted distinct real values", async () => {
    await withMock(ActivityLog, "distinct", async (field) => {
        assert.equal(field, "action");
        return ["USER_LOGIN", "", "EXPO_STATUS_UPDATED", "USER_LOGIN"];
    }, async () => {
        const res = makeRes();
        await getActivityLogActions(makeReq(), res, (e) => { throw e; });
        assert.equal(res.statusCode, 200);
        assert.deepEqual(res.body, {
            success: true,
            actions: ["EXPO_STATUS_UPDATED", "USER_LOGIN"]
        });
    });

    await withMock(ActivityLog, "distinct", async (field) => {
        assert.equal(field, "entityType");
        return ["User", "", "Expo", "User", "Booth"];
    }, async () => {
        const res = makeRes();
        await getActivityLogEntityTypes(makeReq(), res, (e) => { throw e; });
        assert.equal(res.statusCode, 200);
        assert.deepEqual(res.body, {
            success: true,
            entityTypes: ["Booth", "Expo", "User"]
        });
    });
});

const makeStreamRes = () => ({
    statusCode: 200,
    headers: {},
    body: null,
    chunks: [],
    headersSent: false,
    destroyed: false,
    writableEnded: false,
    status(code) { this.statusCode = code; return this; },
    setHeader(key, value) { this.headers[String(key).toLowerCase()] = value; },
    write(chunk) { this.headersSent = true; this.chunks.push(String(chunk)); return true; },
    end() { this.headersSent = true; this.writableEnded = true; return this; },
    json(payload) { this.body = payload; return this; },
    destroy(error) { this.destroyed = true; this.destroyError = error; },
    once() {},
    off() {}
});

const makeExportChain = (logs, onFind, onSort) => {
    const chain = {
        populate: () => chain,
        sort: (sort) => { onSort?.(sort); return chain; },
        lean: () => chain,
        cursor: () => ({
            async *[Symbol.asyncIterator]() {
                for (const log of logs) yield log;
            }
        })
    };
    return (filter) => { onFind?.(filter); return chain; };
};

test("exportActivityLogs streams every filtered row with injection-safe CSV", async () => {
    let capturedFilter;
    let capturedSort;
    let capturedPopulate;
    const logs = [
        {
            _id: "l1",
            action: "USER_UPDATED",
            entityType: "User",
            entityId: "507f1f77bcf86cd799439011",
            description: '=SUM(A1:A2), "quoted"',
            createdAt: "2026-12-23T10:00:00.000Z",
            actor: { fullName: "=Evil", email: "+attacker@example.com", role: "Admin" }
        },
        {
            _id: "l2",
            action: "USER_LOGIN",
            entityType: "User",
            entityId: "507f1f77bcf86cd799439012",
            description: "  =2+2",
            createdAt: "2026-12-22T10:00:00.000Z",
            actor: null
        }
    ];

    await withMock(ActivityLog, "find", (filter) => {
        capturedFilter = filter;
        const base = makeExportChain(logs, undefined, (sort) => { capturedSort = sort; });
        const chain = base(filter);
        const originalPopulate = chain.populate;
        chain.populate = (path, select) => {
            capturedPopulate = [path, select];
            return originalPopulate(path, select);
        };
        return chain;
    }, async () => {
        const res = makeStreamRes();
        const req = makeReq({
            query: {
                page: "99",
                limit: "5",
                action: "USER_UPDATED",
                entityType: "User",
                from: "2026-12-01",
                to: "2026-12-31"
            }
        });
        await exportActivityLogs(req, res, (e) => { throw e; });

        assert.equal(res.statusCode, 200);
        assert.equal(res.writableEnded, true);
        assert.equal(res.headers["content-type"], "text/csv; charset=utf-8");
        assert.equal(res.headers["cache-control"], "no-store");
        assert.match(res.headers["content-disposition"], /^attachment; filename="activity-logs-\d{4}-\d{2}-\d{2}\.csv"$/);

        assert.equal(capturedFilter.action, "USER_UPDATED");
        assert.equal(capturedFilter.entityType, "User");
        assert.ok(capturedFilter.createdAt.$gte instanceof Date);
        assert.ok(capturedFilter.createdAt.$lte instanceof Date);
        assert.deepEqual(capturedSort, { createdAt: -1 });
        assert.deepEqual(capturedPopulate, ["actor", "fullName role email"]);

        const csv = res.chunks.join("");
        assert.equal(csv.startsWith("\uFEFF"), true);
        const lines = csv.slice(1).trimEnd().split("\n");
        assert.equal(lines.length, 3);
        assert.equal(lines[0], "When,Action,Actor,ActorEmail,ActorRole,EntityType,EntityId,Description");
        assert.match(lines[1], /^"[^"]+",USER_UPDATED,'=Evil,'\+attacker@example\.com,Admin,User,507f1f77bcf86cd799439011,"'=SUM\(A1:A2\), ""quoted"""$/);
        assert.match(lines[2], /^"[^"]+",USER_LOGIN,System,,,User,507f1f77bcf86cd799439012,'  =2\+2$/);
        assert.equal(csv.endsWith("\n"), true);
    });
});

test("exportActivityLogs rejects invalid filters before writing headers", async () => {
    const res = makeStreamRes();
    await exportActivityLogs(makeReq({ query: { action: "DROP TABLE" } }), res, (e) => { throw e; });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.chunks.length, 0);
    assert.equal(res.writableEnded, false);
    assert.equal(res.headers["content-type"], undefined);
});

test("exportActivityLogs returns a header-only CSV when actor search has no matches", async () => {
    let findCalled = false;
    await withMock(User, "find", () => ({ select: () => ({ limit: async () => [] }) }), async () => {
        await withMock(ActivityLog, "find", () => { findCalled = true; throw new Error("should not query logs"); }, async () => {
            const res = makeStreamRes();
            await exportActivityLogs(makeReq({ query: { actor: "nobody-matches" } }), res, (e) => { throw e; });
            assert.equal(findCalled, false);
            assert.equal(res.statusCode, 200);
            assert.equal(res.writableEnded, true);
            assert.equal(
                res.chunks.join(""),
                "\uFEFFWhen,Action,Actor,ActorEmail,ActorRole,EntityType,EntityId,Description\n"
            );
        });
    });
});
