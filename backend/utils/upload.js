const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");

// Vercel's filesystem is read-only except the temp directory.
const UPLOAD_ROOT = process.env.VERCEL
    ? path.join(require("os").tmpdir(), "uploads")
    : path.join(__dirname, "..", "uploads");
const IMAGE_DIR = path.join(UPLOAD_ROOT, "images");
const DOCUMENT_DIR = path.join(UPLOAD_ROOT, "documents");
const AVATAR_DIR = path.join(UPLOAD_ROOT, "avatars");

[UPLOAD_ROOT, IMAGE_DIR, DOCUMENT_DIR, AVATAR_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

const IMAGE_UPLOAD_MESSAGE = "Only JPG, JPEG, PNG or WEBP images up to 2MB are allowed.";

const IMAGE_MIME_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp"
]);

const DOCUMENT_MIME_TYPES = new Set([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
]);

const DOCUMENT_SIGNATURES = {
    pdf: { ext: ".pdf", mime: "application/pdf" },
    doc: { ext: ".doc", mime: "application/msword" },
    docx: {
        ext: ".docx",
        mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }
};

const extFromMime = (mime) => {
    if (mime === "image/jpeg" || mime === "image/jpg") return ".jpg";
    if (mime === "image/png") return ".png";
    if (mime === "image/webp") return ".webp";
    if (mime === "application/pdf") return ".pdf";
    if (mime === "application/msword") return ".doc";
    if (mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return ".docx";
    return "";
};

const makeStorage = (directory, options = {}) =>
    multer.diskStorage({
        destination: (req, file, callback) => callback(null, directory),
        filename: (req, file, callback) => {
            const unique = crypto.randomBytes(16).toString("hex");
            if (options.randomNameOnly) {
                return callback(null, `${Date.now()}-${unique}`);
            }
            const safeExt = options.forceExt || extFromMime(file.mimetype) || "";
            callback(null, `${Date.now()}-${unique}${safeExt}`);
        }
    });

const makeFilter = (allowedTypes, errorMessage) => (req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
        return callback(new Error(errorMessage || "Unsupported file type."));
    }
    callback(null, true);
};

const detectImageMime = (filePath) => {
    let descriptor;

    try {
        descriptor = fs.openSync(filePath, "r");
        const header = Buffer.alloc(12);
        const bytes = fs.readSync(descriptor, header, 0, header.length, 0);

        if (bytes >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
            return "image/jpeg";
        }

        if (
            bytes >= 8 &&
            header.subarray(0, 8).equals(
                Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
            )
        ) {
            return "image/png";
        }

        if (
            bytes >= 12 &&
            header.subarray(0, 4).toString("ascii") === "RIFF" &&
            header.subarray(8, 12).toString("ascii") === "WEBP"
        ) {
            return "image/webp";
        }
    } catch {
        return "";
    } finally {
        if (descriptor !== undefined) {
            try {
                fs.closeSync(descriptor);
            } catch {
                // Ignore cleanup errors; the upload is rejected either way.
            }
        }
    }

    return "";
};

const readFileHeader = (filePath, length = 8) => {
    let descriptor;
    try {
        descriptor = fs.openSync(filePath, "r");
        const header = Buffer.alloc(length);
        const bytes = fs.readSync(descriptor, header, 0, length, 0);
        return header.subarray(0, bytes);
    } catch {
        return Buffer.alloc(0);
    } finally {
        if (descriptor !== undefined) {
            try { fs.closeSync(descriptor); } catch { /* ignore */ }
        }
    }
};

const detectDocumentType = (filePath) => {
    const header = readFileHeader(filePath, 8);
    if (header.length >= 5 && header.subarray(0, 5).toString("ascii") === "%PDF-") {
        return DOCUMENT_SIGNATURES.pdf;
    }

    // OLE Compound File (legacy .doc)
    const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    if (header.length >= 8 && header.subarray(0, 8).equals(ole)) {
        return DOCUMENT_SIGNATURES.doc;
    }

    // DOCX is a ZIP container. Verify PK header and OOXML markers.
    if (header.length >= 4 && header[0] === 0x50 && header[1] === 0x4b && (header[2] === 0x03 || header[2] === 0x05 || header[2] === 0x07) && (header[3] === 0x04 || header[3] === 0x06 || header[3] === 0x08)) {
        try {
            const buf = fs.readFileSync(filePath);
            const text = buf.toString("latin1");
            if (text.includes("word/") || text.includes("[Content_Types].xml")) {
                return DOCUMENT_SIGNATURES.docx;
            }
        } catch {
            return null;
        }
    }

    return null;
};

const deleteUploadedFile = (file) => {
    const filePath = file?.path;
    if (!filePath) return;
    try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
        // ignore cleanup errors
    }
};

const finalizeValidatedUpload = (file, detected) => {
    if (!file || !detected) return file;
    const safeExt = detected.ext || extFromMime(detected.mime) || "";
    const dir = path.dirname(file.path);
    const currentExt = path.extname(file.filename);
    if (currentExt === safeExt) {
        file.mimetype = detected.mime;
        return file;
    }
    const nextName = `${path.basename(file.filename, currentExt)}${safeExt}`;
    const nextPath = path.join(dir, nextName);
    fs.renameSync(file.path, nextPath);
    file.filename = nextName;
    file.path = nextPath;
    file.mimetype = detected.mime;
    return file;
};

const uploadImage = multer({
    storage: makeStorage(IMAGE_DIR),
    fileFilter: makeFilter(IMAGE_MIME_TYPES, IMAGE_UPLOAD_MESSAGE),
    limits: { fileSize: 2 * 1024 * 1024, files: 1 }
}).single("file");

const uploadDocument = multer({
    // Store with a random temp name first; extension is assigned after signature validation.
    storage: makeStorage(DOCUMENT_DIR, { randomNameOnly: true }),
    fileFilter: makeFilter(DOCUMENT_MIME_TYPES),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 }
}).single("file");

const uploadAvatar = multer({
    storage: makeStorage(AVATAR_DIR),
    fileFilter: makeFilter(IMAGE_MIME_TYPES, IMAGE_UPLOAD_MESSAGE),
    limits: { fileSize: 2 * 1024 * 1024, files: 1 }
}).single("avatar");

const publicUrl = (file, req) => {
    if (!file) {
        return "";
    }
    const folder = file.mimetype.startsWith("image/") ? "images" : "documents";
    const filePath = `/uploads/${folder}/${path.basename(file.filename)}`;
    if (!req) {
        return filePath;
    }
    return `${req.protocol}://${req.get("host")}${filePath}`;
};

// Private document URL (served only via authenticated download route).
const documentApiUrl = (file) => {
    if (!file) return "";
    return `/api/v1/uploads/document/${path.basename(file.filename)}`;
};

const avatarPublicUrl = (file, req) => {
    if (!file) {
        return "";
    }
    const filePath = `/uploads/avatars/${path.basename(file.filename)}`;
    if (!req) {
        return filePath;
    }
    return `${req.protocol}://${req.get("host")}${filePath}`;
};

// Removes only avatars previously stored by this app. External URLs are kept.
const removeLocalAvatar = (avatar, req) => {
    if (typeof avatar !== "string" || !avatar.trim()) {
        return;
    }

    let pathname = avatar.trim();

    if (/^https?:\/\//i.test(pathname)) {
        try {
            const parsed = new URL(pathname);
            // Only delete files served by this same host.
            if (parsed.host !== req?.get("host")) {
                return;
            }
            pathname = parsed.pathname;
        } catch {
            return;
        }
    }

    if (!pathname.startsWith("/uploads/avatars/")) {
        return;
    }

    const filename = path.basename(pathname);
    if (!filename) {
        return;
    }

    const filePath = path.join(AVATAR_DIR, filename);

    try {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    } catch {
        // A stale avatar file must never fail the profile update.
    }
};

module.exports = {
    uploadImage,
    uploadDocument,
    uploadAvatar,
    publicUrl,
    documentApiUrl,
    avatarPublicUrl,
    removeLocalAvatar,
    detectImageMime,
    detectDocumentType,
    deleteUploadedFile,
    finalizeValidatedUpload,
    IMAGE_UPLOAD_MESSAGE,
    AVATAR_DIR,
    DOCUMENT_DIR,
    UPLOAD_ROOT
};