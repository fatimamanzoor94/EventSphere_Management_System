/**
 * Focused tests for registration email hardening.
 *
 * These run a small in-memory Express app against the real express-validator
 * chain; they do not use MongoDB or the live API server. DNS is stubbed so the
 * suite is deterministic and never depends on external name servers.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");
const dnsPromises = require("node:dns").promises;

process.env.NODE_ENV = "development";

const { registerValidation } = require("../validators/auth.validator");
const validateRequest = require("../middleware/validateRequest");

const app = express();
app.use(express.json());
app.post("/validate", registerValidation, validateRequest, (req, res) => {
    res.status(200).json({ success: true });
});

let server;
let baseUrl;
let originalResolveMx;

const body = (email) => ({
    fullName: "Avery Morgan",
    email,
    password: "Nimbus!48v",
    role: "Attendee",
    privacyPolicyAccepted: true,
    termsAccepted: true
});

async function validate(email) {
    const response = await fetch(`${baseUrl}/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body(email))
    });
    const data = await response.json();
    return { status: response.status, data };
}

test.before(async () => {
    originalResolveMx = dnsPromises.resolveMx;
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
    dnsPromises.resolveMx = originalResolveMx;

    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
});

test("typo domains are hard-blocked in errors.email", async () => {
    dnsPromises.resolveMx = async () => [{ exchange: "mx.example.test", priority: 10 }];

    const result = await validate("a@gmail.co");
    assert.equal(result.status, 400, JSON.stringify(result.data));
    assert.ok(
        result.data.errors.email.some((message) =>
            message.includes("This email domain looks like a typo. Did you mean gmail.com?")
        ),
        JSON.stringify(result.data)
    );
});

test("domains without MX records are rejected in errors.email", async () => {
    const error = new Error("No MX records");
    error.code = "ENOTFOUND";
    dnsPromises.resolveMx = async () => {
        throw error;
    };

    const result = await validate("a@this-domain-does-not-exist-123456.com");
    assert.equal(result.status, 400, JSON.stringify(result.data));
    assert.ok(
        result.data.errors.email.some((message) =>
            message.includes("This email domain cannot receive emails.")
        ),
        JSON.stringify(result.data)
    );
});

test("DNS timeout fails open so registration is not blocked", async () => {
    dnsPromises.resolveMx = () => new Promise(() => {});

    const result = await validate("a@slow-mail-test.example");
    assert.equal(result.status, 200, JSON.stringify(result.data));
});
