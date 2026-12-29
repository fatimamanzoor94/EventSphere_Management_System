/**
 * Registration validation tests.
 *
 * Run against the isolated server started by `npm run server:test` with
 * TEST_PORT=5002 and TRUST_PROXY=true. Every user created here is removed in
 * the after hook; the live `eventsphere` database is never used.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
require("dotenv").config();

const User = require("../models/User");
const ConsentRecord = require("../models/ConsentRecord");
const ActivityLog = require("../models/ActivityLog");

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:5002/api/v1";
const PASSWORD = "Nimbus!48v";
const suffix = Date.now().toString().slice(-9);

const createdUserIds = new Set();
let ipCounter = 0;
let payloadCounter = 0;
let connection;

const rawUri = process.env.MONGO_URI || "";
const testUri =
    process.env.TEST_MONGO_URI ||
    rawUri.replace(/(\/\/[^/]+\/)([^?]*)/, "$1eventsphere_test");

if (!testUri || !/_test/.test(testUri)) {
    throw new Error("Refusing to run: isolated test database URI is missing.");
}

function nextIp() {
    ipCounter += 1;
    return `10.${(ipCounter >> 16) & 255}.${(ipCounter >> 8) & 255}.${ipCounter & 255}`;
}

function validPayload(overrides = {}) {
    payloadCounter += 1;

    return {
        fullName: "Avery Morgan",
        email: `reg.${suffix}.${payloadCounter}@example.test`,
        password: PASSWORD,
        role: "Attendee",
        privacyPolicyAccepted: true,
        termsAccepted: true,
        ...overrides
    };
}

async function request(path, options = {}) {
    const {
        method = "POST",
        body,
        rawBody,
        contentType = "application/json",
        ip = nextIp(),
        token
    } = options;

    const headers = { "X-Forwarded-For": ip };

    if (contentType) {
        headers["Content-Type"] = contentType;
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const payload = rawBody !== undefined ? rawBody : JSON.stringify(body);

    const response = await fetch(`${BASE}${path}`, {
        method,
        headers,
        body: method === "GET" ? undefined : payload
    });

    const text = await response.text();
    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = { raw: text };
    }

    return { status: response.status, data, headers: response.headers };
}

const register = (body, options = {}) =>
    request("/auth/register", { body, ...options });

function remember(response) {
    if (response.status === 201 && response.data?.user?.id) {
        createdUserIds.add(String(response.data.user.id));
    }

    return response;
}

async function markVerified(email) {
    const result = await User.updateOne(
        { email: String(email).toLowerCase() },
        { $set: { isEmailVerified: true } }
    );
    assert.equal(result.matchedCount, 1, `fixture missing: ${email}`);
}

test.before(async () => {
    connection = await mongoose.connect(testUri);
    assert.equal(connection.connection.name, "eventsphere_test");
});

test.after(async () => {
    const ids = [...createdUserIds];

    if (ids.length) {
        await User.deleteMany({ _id: { $in: ids } });
        await ConsentRecord.deleteMany({ user: { $in: ids } });
        await ActivityLog.deleteMany({ entityId: { $in: ids.map(String) } });
    }

    if (connection) {
        await mongoose.disconnect();
    }
});

// ----------------------------------------------------------------------------
// VALID REGISTRATIONS / ROLES
// ----------------------------------------------------------------------------

test("valid registration works for every public role", async () => {
    for (const role of ["Organizer", "Exhibitor", "Attendee"]) {
        const body = validPayload({
            role,
            email: `valid.${role.toLowerCase()}.${suffix}@example.test`,
            marketingConsent: true
        });
        const response = remember(await register(body));

        assert.equal(response.status, 201, JSON.stringify(response.data));
        assert.equal(response.data.user.role, role);
        assert.equal(response.data.user.isEmailVerified, false);
        assert.equal(response.data.user.email, body.email.toLowerCase());

        for (const forbidden of [
            "password",
            "emailVerificationToken",
            "passwordResetToken",
            "tokenVersion",
            "isActive"
        ]) {
            assert.equal(
                Object.prototype.hasOwnProperty.call(response.data.user, forbidden),
                false,
                `${forbidden} leaked in response`
            );
        }

        const saved = await User.findById(response.data.user.id).select("+password");
        assert.ok(saved);
        assert.notEqual(saved.password, PASSWORD);
        assert.match(saved.password, /^\$2[aby]\$/);
        assert.equal(saved.isEmailVerified, false);
        assert.equal(saved.marketingConsent, true);

        const consents = await ConsentRecord.find({ user: saved._id }).sort({ type: 1 });
        assert.deepEqual(
            consents.map((record) => record.type),
            ["Marketing", "PrivacyPolicy", "Terms"]
        );
        assert.ok(consents.every((record) => record.accepted === true));
        assert.ok(consents.every((record) => typeof record.ip === "string"));
        assert.ok(consents.every((record) => typeof record.userAgent === "string"));
        assert.ok(consents.every((record) => record.version === "1.0"));

        await markVerified(body.email);
        const login = await request("/auth/login", {
            body: { email: body.email, password: PASSWORD }
        });
        assert.equal(login.status, 200, `${role} login failed`);
    }
});

test("role is normalized case-insensitively and Admin is rejected", async () => {
    const lower = remember(
        await register(validPayload({ role: " organizer " }))
    );
    assert.equal(lower.status, 201, JSON.stringify(lower.data));
    assert.equal(lower.data.user.role, "Organizer");

    for (const role of ["Admin", "admin", "Other", "", 7, {}]) {
        const response = await register(validPayload({ role }));
        assert.equal(response.status, 400, `role ${JSON.stringify(role)}: ${JSON.stringify(response.data)}`);
        assert.ok(
            response.data.errors.role?.some((message) =>
                message.includes("valid role")
            ),
            JSON.stringify(response.data)
        );
    }

    const missing = await register(validPayload({ role: undefined }));
    assert.equal(missing.status, 400);
    assert.ok(missing.data.errors.role);
});

// ----------------------------------------------------------------------------
// MISSING / EMPTY FIELDS
// ----------------------------------------------------------------------------

test("missing, empty and whitespace-only values are reported together", async () => {
    const emptyBody = await register({});
    assert.equal(emptyBody.status, 400);
    assert.equal(emptyBody.data.message, "Please correct the highlighted fields.");
    for (const field of [
        "_body", "fullName", "email", "password", "role",
        "privacyPolicyAccepted", "termsAccepted"
    ]) {
        assert.ok(emptyBody.data.errors[field], `missing ${field} error`);
    }

    const whitespace = await register(
        validPayload({ fullName: "   ", email: "   " })
    );
    assert.equal(whitespace.status, 400);
    assert.ok(whitespace.data.errors.fullName);
    assert.ok(whitespace.data.errors.email);

    for (const field of ["fullName", "email", "password", "role"]) {
        const body = validPayload();
        delete body[field];
        const response = await register(body);
        assert.equal(response.status, 400, `missing ${field}`);
        assert.ok(response.data.errors[field], `missing ${field} error`);
    }
});

// ----------------------------------------------------------------------------
// FULL NAME
// ----------------------------------------------------------------------------

test("full name rules accept real names and reject unsafe values", async () => {
    const invalid = [
        "A",
        "A".repeat(61),
        "Avery2",
        "😀 Avery",
        "<script>alert(1)</script>",
        "aaaa",
        "---"
    ];

    for (const fullName of invalid) {
        const response = await register(validPayload({ fullName }));
        assert.equal(response.status, 400, `name ${fullName}: ${JSON.stringify(response.data)}`);
        assert.ok(response.data.errors.fullName, JSON.stringify(response.data));
    }

    for (const fullName of ["Anne-Marie O'Neil", "张伟", "J. R. R. Tolkien"]) {
        const response = remember(await register(validPayload({ fullName })));
        assert.equal(response.status, 201, `name ${fullName}: ${JSON.stringify(response.data)}`);
        assert.equal(response.data.user.fullName, fullName);
    }
});

// ----------------------------------------------------------------------------
// EMAIL
// ----------------------------------------------------------------------------

test("email rules enforce strict format, normalization and uniqueness", async () => {
    const invalidEmails = [
        "foobar.example.com",
        "foo bar@example.com",
        "foo..bar@example.com",
        "foo@example",
        `${"a".repeat(250)}@example.com`,
        "someone@mailinator.com",
        { $gt: "" }
    ];

    for (const email of invalidEmails) {
        const response = await register(validPayload({ email }));
        assert.equal(response.status, 400, `email ${JSON.stringify(email)}: ${JSON.stringify(response.data)}`);
        assert.ok(response.data.errors.email, JSON.stringify(response.data));
    }

    const uppercaseEmail = `RegUpper.${suffix}@Example.COM`;
    const created = remember(
        await register(validPayload({ email: uppercaseEmail }))
    );
    assert.equal(created.status, 201, JSON.stringify(created.data));
    assert.equal(created.data.user.email, uppercaseEmail.toLowerCase());

    const duplicate = await register(
        validPayload({ email: uppercaseEmail.toLowerCase() })
    );
    assert.equal(duplicate.status, 409, JSON.stringify(duplicate.data));
    assert.ok(duplicate.data.errors.email);
    assert.match(duplicate.data.message, /already exists/i);
});

test("two simultaneous registrations with one email produce only one user", async () => {
    const email = `race.${suffix}@example.test`;
    const [first, second] = await Promise.all([
        register(validPayload({ email })),
        register(validPayload({ email }))
    ]);

    const statuses = [first.status, second.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    for (const response of [first, second]) {
        remember(response);
    }

    const count = await User.countDocuments({ email });
    assert.equal(count, 1);
});

// ----------------------------------------------------------------------------
// PASSWORD
// ----------------------------------------------------------------------------

test("password rules return separate readable errors", async () => {
    const cases = [
        ["too short", { password: "Ab1!" }, "8-64 characters"],
        ["too long", { password: `A${"a".repeat(63)}1!` }, "8-64 characters"],
        ["no uppercase", { password: "nimbus!48v" }, "uppercase"],
        ["no lowercase", { password: "NIMBUS!48V" }, "lowercase"],
        ["no digit", { password: "Nimbus!abc" }, "digit"],
        ["no special", { password: "Nimbus48vX" }, "special character"],
        ["whitespace", { password: "Nimbus !48v" }, "whitespace"],
        ["common", { password: "Password1" }, "too common"],
        ["email local part", { password: "Nimbus!48v", email: `nimbus.${suffix}@example.test` }, "must not contain"],
        ["full name", { password: "AveryMorgan!4" }, "must not contain"],
        ["sequence", { password: "Abcdefgh1!" }, "sequential"],
        ["keyboard run", { password: "Qwertyui1!" }, "sequential"],
        ["non-string", { password: 12345678 }, "string"]
    ];

    for (const [label, overrides, expectedMessage] of cases) {
        const body = validPayload(overrides);
        const response = await register(body);
        assert.equal(response.status, 400, `${label}: ${JSON.stringify(response.data)}`);
        assert.ok(
            response.data.errors.password?.some((message) =>
                message.toLowerCase().includes(expectedMessage.toLowerCase())
            ),
            `${label}: ${JSON.stringify(response.data)}`
        );
    }
});

test("confirmPassword is validated when sent and is not stored", async () => {
    const mismatch = await register(
        validPayload({ confirmPassword: "Other!48v" })
    );
    assert.equal(mismatch.status, 400);
    assert.deepEqual(mismatch.data.errors.confirmPassword, ["Passwords do not match."]);

    const match = remember(await register(validPayload({ confirmPassword: PASSWORD })));
    assert.equal(match.status, 201, JSON.stringify(match.data));

    const saved = await User.findById(match.data.user.id).select("+password");
    assert.equal(
        Object.prototype.hasOwnProperty.call(saved.toObject(), "confirmPassword"),
        false
    );
});

// ----------------------------------------------------------------------------
// CONSENTS
// ----------------------------------------------------------------------------

test("consents are strict booleans and marketing defaults to false", async () => {
    const cases = [
        ["privacy false", { privacyPolicyAccepted: false }, "privacy policy"],
        ["privacy missing", { privacyPolicyAccepted: undefined }, "privacy policy"],
        ["privacy string", { privacyPolicyAccepted: "true" }, "privacy policy"],
        ["terms false", { termsAccepted: false }, "terms of service"],
        ["terms missing", { termsAccepted: undefined }, "terms of service"],
        ["terms string", { termsAccepted: "true" }, "terms of service"],
        ["marketing string", { marketingConsent: "true" }, "Marketing consent"]
    ];

    for (const [label, overrides, expectedMessage] of cases) {
        const response = await register(validPayload(overrides));
        assert.equal(response.status, 400, `${label}: ${JSON.stringify(response.data)}`);
        assert.ok(
            Object.values(response.data.errors).flat().some((message) =>
                message.toLowerCase().includes(expectedMessage.toLowerCase())
            ),
            `${label}: ${JSON.stringify(response.data)}`
        );
    }

    const omitted = remember(await register(validPayload()));
    assert.equal(omitted.status, 201, JSON.stringify(omitted.data));

    const saved = await User.findById(omitted.data.user.id);
    assert.equal(saved.marketingConsent, false);

    const consents = await ConsentRecord.find({ user: saved._id });
    assert.deepEqual(consents.map((record) => record.type).sort(), ["PrivacyPolicy", "Terms"]);
});

// ----------------------------------------------------------------------------
// MASS ASSIGNMENT / BODY SHAPE
// ----------------------------------------------------------------------------

test("mass-assignment fields are silently ignored", async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const suppliedCreatedAt = "2000-01-01T00:00:00.000Z";
    const response = remember(
        await register(
            validPayload({
                isAdmin: true,
                status: "active",
                isVerified: true,
                emailVerified: true,
                permissions: ["admin"],
                createdAt: suppliedCreatedAt,
                _id: fakeId,
                tokens: ["secret"]
            })
        )
    );

    assert.equal(response.status, 201, JSON.stringify(response.data));
    assert.notEqual(response.data.user.id, fakeId);

    const saved = await User.findById(response.data.user.id);
    const object = saved.toObject();
    assert.equal(object.role, "Attendee");
    assert.equal(object.isActive, true);
    assert.equal(object.isEmailVerified, false);
    // createdAt is a real schema timestamp; the injected value must be ignored.
    assert.notEqual(object.createdAt.toISOString(), suppliedCreatedAt);

    for (const forbidden of [
        "isAdmin", "status", "isVerified", "emailVerified", "permissions", "tokens"
    ]) {
        assert.equal(
            Object.prototype.hasOwnProperty.call(object, forbidden),
            false,
            `${forbidden} was persisted`
        );
    }
});

test("body shape, content type and size are rejected clearly", async () => {
    const array = await register([]);
    assert.equal(array.status, 400);
    assert.ok(array.data.errors._body);

    const nullBody = await register(null);
    assert.equal(nullBody.status, 400);

    const empty = await request("/auth/register", {
        rawBody: "",
        contentType: "application/json"
    });
    assert.equal(empty.status, 400);
    assert.ok(empty.data.errors._body);

    const wrongType = await request("/auth/register", {
        rawBody: JSON.stringify(validPayload()),
        contentType: "text/plain"
    });
    assert.equal(wrongType.status, 400);
    assert.ok(wrongType.data.errors._body);

    const oversized = await register(
        validPayload({ note: "x".repeat(11 * 1024) })
    );
    assert.equal(oversized.status, 413, JSON.stringify(oversized.data));
    assert.match(oversized.data.message, /10kb/i);
});

// ----------------------------------------------------------------------------
// RATE LIMIT / REGRESSIONS
// ----------------------------------------------------------------------------

test("register limiter returns 429 with Retry-After", async () => {
    const ip = nextIp();
    let last = null;

    for (let attempt = 0; attempt < 6; attempt += 1) {
        last = await register(
            validPayload({
                email: `limit.${suffix}.${attempt}@example.test`,
                termsAccepted: false
            }),
            { ip }
        );
    }

    assert.equal(last.status, 429, JSON.stringify(last.data));
    assert.ok(Number(last.headers.get("retry-after")) > 0);
    assert.match(last.data.message, /too many registration attempts/i);
});

test("login is blocked until email is verified", async () => {
    const body = validPayload({
        email: `unverified.${suffix}@example.test`
    });
    const created = remember(await register(body));
    assert.equal(created.status, 201, JSON.stringify(created.data));

    const blocked = await request("/auth/login", {
        body: { email: body.email, password: PASSWORD }
    });
    assert.equal(blocked.status, 403, JSON.stringify(blocked.data));
    assert.equal(blocked.data.code, "EMAIL_NOT_VERIFIED");
    assert.match(blocked.data.message, /verify your email/i);

    await markVerified(body.email);
    const allowed = await request("/auth/login", {
        body: { email: body.email, password: PASSWORD }
    });
    assert.equal(allowed.status, 200, JSON.stringify(allowed.data));
});

test("fresh registration, login and email verification still work", async () => {
    const body = validPayload({
        email: `regression.${suffix}@example.test`
    });
    const created = remember(await register(body));
    assert.equal(created.status, 201, JSON.stringify(created.data));

    await markVerified(body.email);
    const login = await request("/auth/login", {
        body: { email: body.email, password: PASSWORD }
    });
    assert.equal(login.status, 200, JSON.stringify(login.data));
    assert.ok(login.data.token);

    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");

    const fixture = await User.create({
        fullName: "Verify Tester",
        email: `verify.${suffix}@example.test`,
        password: await require("bcryptjs").hash(PASSWORD, 12),
        role: "Attendee",
        emailVerificationToken: hashedToken,
        emailVerificationExpires: Date.now() + 60 * 60 * 1000
    });
    createdUserIds.add(String(fixture._id));

    const verified = await request(`/auth/verify-email/${rawToken}`, {
        method: "GET"
    });
    assert.equal(verified.status, 200, JSON.stringify(verified.data));

    const verifiedUser = await User.findById(fixture._id);
    assert.equal(verifiedUser.isEmailVerified, true);
    assert.equal(verifiedUser.emailVerificationToken, null);

    const adminLogin = await request("/auth/login", {
        body: {
            email: "admin.test@eventsphere.local",
            password: "TestAdmin@123"
        }
    });
    assert.equal(adminLogin.status, 200, JSON.stringify(adminLogin.data));
});
