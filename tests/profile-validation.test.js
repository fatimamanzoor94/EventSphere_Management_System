/**
 * Focused tests for profile update validation.
 *
 * These run a small in-memory Express app against the real express-validator
 * chain; they do not use MongoDB or the live API server. Upload signature
 * handling is covered separately because it needs real multipart payloads.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");

const { updateProfileValidation } = require("../validators/auth.validator");
const validateRequest = require("../middleware/validateRequest");

const app = express();
app.use(express.json());
app.put("/validate", updateProfileValidation, validateRequest, (req, res) => {
    res.status(200).json({ success: true, body: req.body });
});

let server;
let baseUrl;

async function validate(payload) {
    const response = await fetch(`${baseUrl}/validate`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });
    const data = await response.json();
    return { status: response.status, data };
}

const messages = {
    fullName:
        "Full name must be 2-60 characters and contain only letters, spaces, apostrophes, hyphens or periods.",
    repeatedName: "Full name cannot be a single repeated character.",
    phone:
        "Enter a valid Pakistani phone number (03XXXXXXXXX, +923XXXXXXXXX or 00923XXXXXXXXX).",
    organization:
        "Organization must be 80 characters or fewer and contain at least 2 letters.",
    avatar: "Enter a valid http or https image URL without spaces.",
    bio: "Bio must be 10-300 characters and contain letters, not only numbers or symbols.",
    repeatedBio: "Bio cannot be a single repeated character or word."
};

test.before(async () => {
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
});

test("valid values are accepted and normalized", async () => {
    const result = await validate({
        fullName: "  Ali   Khan  ",
        phone: "+92 300 1234567",
        organization: " Acme & Sons, Ltd. ",
        bio: " I organize technology conferences. ",
        avatar: " https://cdn.example.com/image.webp "
    });

    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.deepEqual(result.data.body, {
        fullName: "Ali Khan",
        phone: "03001234567",
        organization: "Acme & Sons, Ltd.",
        bio: "I organize technology conferences.",
        avatar: "https://cdn.example.com/image.webp"
    });
});

test("Unicode names, organizations and bios are accepted", async () => {
    const result = await validate({
        fullName: "\u0639\u0644\u06cc \u062e\u0627\u0646",
        organization: "\u0627\u06cc\u0648\u0646\u0679 \u0633\u06c1\u0648\u0644\u06cc\u06ba",
        bio: "\u0645\u06cc\u06ba \u0627\u06cc\u0648\u0646\u0679\u0633 \u06a9\u0627 \u0627\u0646\u062a\u0638\u0627\u0645 \u06a9\u0631\u062a\u0627 \u06c1\u0648\u06ba\u06d4"
    });

    assert.equal(result.status, 200, JSON.stringify(result.data));
});

test("full name rejects unsafe values", async () => {
    const invalidNames = [
        ["", "Full name is required."],
        ["   ", "Full name is required."],
        ["A", messages.fullName],
        ["A".repeat(61), messages.fullName],
        ["Ali 123", messages.fullName],
        ["Ali @ Khan", messages.fullName],
        ["Ali \u{1F600}", messages.fullName],
        ["aaaa", messages.repeatedName]
    ];

    for (const [fullName, message] of invalidNames) {
        const result = await validate({ fullName });
        assert.equal(result.status, 400, `${fullName} was accepted`);
        assert.deepEqual(result.data.errors.fullName, [message], fullName);
    }
});

test("full name strips simple HTML before validating", async () => {
    const result = await validate({ fullName: "<b>Ali</b> Khan" });
    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.equal(result.data.body.fullName, "Ali Khan");
});

test("phone accepts supported formats and rejects unsafe values", async () => {
    for (const phone of [
        "03001234567",
        "0300-1234567",
        "+92 300 1234567",
        "00923 001234567"
    ]) {
        const result = await validate({ fullName: "Ali Khan", phone });
        assert.equal(result.status, 200, `${phone}: ${JSON.stringify(result.data)}`);
        assert.equal(result.data.body.phone, "03001234567");
    }

    for (const phone of [
        "03OO1234567",
        "0300123456",
        "03000000000",
        "+923000000000",
        0,
        null
    ]) {
        const result = await validate({ fullName: "Ali Khan", phone });
        assert.equal(result.status, 400, `${phone} was accepted`);
        assert.deepEqual(result.data.errors.phone, [messages.phone], String(phone));
    }
});

test("organization accepts allowed characters and rejects other values", async () => {
    for (const organization of ["", "   ", "Acme & Sons, Ltd.", "AB1"]) {
        const result = await validate({ fullName: "Ali Khan", organization });
        assert.equal(result.status, 200, `${organization}: ${JSON.stringify(result.data)}`);
    }

    for (const organization of ["12345", "!!!&&", "A1", "A".repeat(81), "Acme @ Labs", []]) {
        const result = await validate({ fullName: "Ali Khan", organization });
        assert.equal(result.status, 400, `${organization} was accepted`);
        assert.deepEqual(
            result.data.errors.organization,
            [messages.organization],
            String(organization)
        );
    }
});

test("avatar URL accepts http and https but rejects other schemes", async () => {
    for (const avatar of [
        "",
        "https://cdn.example.com/image.webp",
        "http://cdn.example.com/image.png",
        "https://cdn.example.com/avatar/123"
    ]) {
        const result = await validate({ fullName: "Ali Khan", avatar });
        assert.equal(result.status, 200, `${avatar}: ${JSON.stringify(result.data)}`);
    }

    for (const avatar of [
        "javascript:alert(1)",
        "data:image/png;base64,abc",
        "file:///C:/secret.png",
        "https://example.com/a b.jpg",
        `https://example.com/${"a".repeat(500)}`,
        42
    ]) {
        const result = await validate({ fullName: "Ali Khan", avatar });
        assert.equal(result.status, 400, `${avatar} was accepted`);
        assert.deepEqual(result.data.errors.avatar, [messages.avatar], String(avatar));
    }
});

test("bio strips HTML and rejects empty-meaning or repeated content", async () => {
    const valid = await validate({
        fullName: "Ali Khan",
        bio: "<b>Hello</b> world from the event team."
    });
    assert.equal(valid.status, 200, JSON.stringify(valid.data));
    assert.equal(valid.data.body.bio, "Hello world from the event team.");

    const invalidBios = [
        ["Short bio", messages.bio],
        ["a".repeat(301), "Bio cannot exceed 300 characters."],
        ["123456789012345", messages.bio],
        ["!!!!!!!!!!!!!!", messages.bio],
        ["aaaaaaaaaaaa", messages.repeatedBio],
        ["test test test test", messages.repeatedBio],
        [12, messages.bio]
    ];

    for (const [bio, message] of invalidBios) {
        const result = await validate({ fullName: "Ali Khan", bio });
        assert.equal(result.status, 400, `${bio} was accepted`);
        assert.deepEqual(result.data.errors.bio, [message], String(bio));
    }
});

test("immutable and unknown fields are ignored", async () => {
    const result = await validate({
        fullName: "Ali Khan",
        email: "hacker@example.test",
        role: "Admin",
        isEmailVerified: true,
        password: "NewPassword!1"
    });

    assert.equal(result.status, 200, JSON.stringify(result.data));
    assert.deepEqual(Object.keys(result.data.body), ["fullName"]);
});
