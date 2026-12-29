const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const {
  detectDocumentType,
  detectImageMime,
  finalizeValidatedUpload,
  deleteUploadedFile
} = require("../utils/upload");
const { ensureJwtSecret } = require("../utils/authToken");

const tmp = (name, buf) => {
  const p = path.join(os.tmpdir(), `es-${Date.now()}-${Math.random().toString(16).slice(2)}-${name}`);
  fs.writeFileSync(p, buf);
  return p;
};

test("detectDocumentType accepts real PDF signature and rejects spoofed MIME payload", () => {
  const pdf = tmp("real.pdf", Buffer.from("%PDF-1.4\n%fake\n"));
  const fake = tmp("fake.pdf", Buffer.from("not a pdf at all"));
  try {
    const ok = detectDocumentType(pdf);
    assert.ok(ok);
    assert.equal(ok.mime, "application/pdf");
    assert.equal(detectDocumentType(fake), null);
  } finally {
    fs.unlinkSync(pdf);
    fs.unlinkSync(fake);
  }
});

test("detectDocumentType accepts DOCX zip signature and rejects random zip-like junk", () => {
  // Minimal ZIP local file header + OOXML marker
  const docx = tmp("real.docx", Buffer.concat([Buffer.from([0x50,0x4b,0x03,0x04]), Buffer.from("....word/document.xml")]));
  const junk = tmp("junk.docx", Buffer.concat([Buffer.from([0x50,0x4b,0x03,0x04]), Buffer.from("random")]));
  try {
    const ok = detectDocumentType(docx);
    assert.ok(ok);
    assert.equal(ok.ext, ".docx");
    assert.equal(detectDocumentType(junk), null);
  } finally {
    fs.unlinkSync(docx);
    fs.unlinkSync(junk);
  }
});

test("detectDocumentType accepts legacy DOC OLE signature", () => {
  const doc = tmp("real.doc", Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1,0x00,0x00]));
  try {
    const ok = detectDocumentType(doc);
    assert.ok(ok);
    assert.equal(ok.mime, "application/msword");
  } finally {
    fs.unlinkSync(doc);
  }
});

test("detectImageMime rejects non-image bytes", () => {
  const fake = tmp("fake.png", Buffer.from("this is not an image"));
  try {
    assert.equal(detectImageMime(fake), "");
  } finally {
    fs.unlinkSync(fake);
  }
});

test("finalizeValidatedUpload assigns safe extension from detected type", () => {
  const p = tmp("uploadtmp", Buffer.from("%PDF-1.4\n"));
  const file = { filename: path.basename(p), path: p, mimetype: "application/octet-stream" };
  try {
    finalizeValidatedUpload(file, { ext: ".pdf", mime: "application/pdf" });
    assert.equal(file.mimetype, "application/pdf");
    assert.ok(file.filename.endsWith(".pdf"));
    assert.ok(fs.existsSync(file.path));
  } finally {
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
  }
});

test("ensureJwtSecret rejects missing or short secrets", () => {
  const prev = process.env.JWT_SECRET;
  try {
    delete process.env.JWT_SECRET;
    assert.throws(() => ensureJwtSecret());
    process.env.JWT_SECRET = "short-secret";
    assert.throws(() => ensureJwtSecret());
    process.env.JWT_SECRET = "a".repeat(32);
    assert.equal(ensureJwtSecret(), "a".repeat(32));
  } finally {
    if (prev === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prev;
  }
});

test("deleteUploadedFile removes temp file", () => {
  const p = tmp("del.bin", Buffer.from("x"));
  assert.ok(fs.existsSync(p));
  deleteUploadedFile({ path: p });
  assert.ok(!fs.existsSync(p));
});
