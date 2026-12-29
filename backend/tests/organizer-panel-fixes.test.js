const test = require("node:test");
const assert = require("node:assert/strict");

const Expo = require("../models/Expo");
const Session = require("../models/Session");
const { publishExpo, unpublishExpo } = require("../controllers/expoController");
const {
    createSession,
    updateSession,
    validateSessionWindow
} = require("../controllers/sessionController");

const EXPO_ID = "507f1f77bcf86cd799439021";
const SESSION_ID = "507f1f77bcf86cd799439022";
const ORGANIZER_ID = "507f1f77bcf86cd799439011";

const makeRes = () => ({
    statusCode: 200,
    body: null,
    status(code) {
        this.statusCode = code;
        return this;
    },
    json(payload) {
        this.body = payload;
        return this;
    }
});

const makeReq = (overrides = {}) => ({
    params: { id: EXPO_ID },
    body: {},
    user: { _id: ORGANIZER_ID, role: "Organizer" },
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

const mockExpo = (overrides = {}) => ({
    _id: EXPO_ID,
    title: "Fintech Expo",
    category: "Fintech",
    status: "Published",
    isPublished: true,
    organizer: ORGANIZER_ID,
    startDate: new Date("2027-05-01T09:00:00.000Z"),
    endDate: new Date("2027-05-03T18:00:00.000Z"),
    registrationDeadline: new Date("2027-04-30T18:00:00.000Z"),
    save: async function () {
        this.saved = true;
        return this;
    },
    ...overrides
});

test("unpublishExpo returns a clear category error instead of a server error", async () => {
    const expo = mockExpo();
    await withMock(Expo, "findOne", async () => expo, async () => {
        const res = makeRes();
        await unpublishExpo(makeReq(), res);
        assert.equal(res.statusCode, 400);
        assert.match(res.body.message, /invalid category/i);
        assert.match(res.body.message, /edit the expo/i);
        assert.equal(expo.saved, undefined);
    });
});

test("publishExpo returns a clear category error instead of a server error", async () => {
    const expo = mockExpo({ status: "Draft", isPublished: false });
    await withMock(Expo, "findOne", async () => expo, async () => {
        const res = makeRes();
        await publishExpo(makeReq(), res);
        assert.equal(res.statusCode, 400);
        assert.match(res.body.message, /invalid category/i);
        assert.equal(expo.saved, undefined);
    });
});

test("validateSessionWindow rejects a session before the expo and accepts one inside it", () => {
    const expo = mockExpo({ category: "Technology" });
    assert.match(
        validateSessionWindow(
            new Date("2027-01-05T10:00:00.000Z"),
            new Date("2027-01-05T11:00:00.000Z"),
            expo
        ),
        /within the expo dates \(2027-05-01 to 2027-05-03\)/
    );
    assert.equal(
        validateSessionWindow(
            new Date("2027-05-02T10:00:00.000Z"),
            new Date("2027-05-02T11:00:00.000Z"),
            expo
        ),
        null
    );
    assert.equal(
        validateSessionWindow(
            new Date("2027-05-03T20:00:00.000Z"),
            new Date("2027-05-03T21:00:00.000Z"),
            expo
        ),
        null
    );
    assert.match(
        validateSessionWindow(
            new Date("2027-05-04T09:00:00.000Z"),
            new Date("2027-05-04T10:00:00.000Z"),
            expo
        ),
        /within the expo dates/
    );
});

test("createSession rejects dates outside the expo window", async () => {
    let created = false;
    await withMock(Expo, "findOne", async () => mockExpo({ category: "Technology" }), async () => {
        await withMock(Session, "create", async () => { created = true; }, async () => {
            const res = makeRes();
            const req = makeReq({
                body: {
                    expo: EXPO_ID,
                    title: "Opening keynote",
                    startTime: "2027-01-05T10:00:00.000Z",
                    endTime: "2027-01-05T11:00:00.000Z"
                }
            });
            await createSession(req, res);
            assert.equal(res.statusCode, 400);
            assert.match(res.body.message, /within the expo dates/);
            assert.equal(created, false);
        });
    });
});

test("updateSession rejects dates outside the expo window", async () => {
    let saved = false;
    const session = {
        _id: SESSION_ID,
        expo: { toString: () => EXPO_ID },
        title: "Opening keynote",
        startTime: new Date("2027-01-05T10:00:00.000Z"),
        endTime: new Date("2027-01-05T11:00:00.000Z"),
        save: async function () {
            saved = true;
            return this;
        }
    };
    await withMock(Session, "findById", async () => session, async () => {
        await withMock(Expo, "findOne", async () => mockExpo({ category: "Technology" }), async () => {
            const res = makeRes();
            const req = makeReq({ body: { startTime: "2027-01-05T10:00:00.000Z" } });
            await updateSession(req, res);
            assert.equal(res.statusCode, 400);
            assert.match(res.body.message, /within the expo dates/);
            assert.equal(saved, false);
        });
    });
});
