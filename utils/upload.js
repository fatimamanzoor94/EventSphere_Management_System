const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");

// Vercel's filesystem is read-only except /tmp, so uploads go there in
// production on Vercel. Everywhere else the local uploads folder is used.
// Note: /tmp is temporary on Vercel; use Cloudinary/S3 for permanent files.
const UPLOAD_ROOT = process.env.VERCEL
    ? path.join("/tmp", "uploads")
    : path.join(__dirname, "..", "uploads");
const IMAGE_DIR = path.join(UPLOAD_ROOT, "images");
const DOCUMENT_DIR = path.join(UPLOAD_ROOT, "documents");
const AVATAR_DIR = path.join(UPLOAD_ROOT, "avatars");

// A failure to create folders must never crash the server on startup.
[UPLOAD_ROOT, IMAGE_DIR, DOCUMENT_DIR, AVATAR_DIR].forEach((dir) => {
    try {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    } catch (error) {
        console.warn(`Could not create upload directory ${dir}: ${error.message}`);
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

const makeStorage = (directory) =>
    multer.diskStorage({
        destination: (req, file, callback) => {
            // Re-create the folder if the serverless instance lost it.
            try {
                fs.mkdirSync(directory, { recursive: true });
            } catch (error) {
                return callback(error);
            }
            callback(null, directory);
        },
        filename: (req, file, callback) => {
            const safeName = path
                .basename(file.originalname)
                .replace(/[^a-zA-Z0-9._-]/g, "_")
                .slice(-80);
            const unique = crypto.randomBytes(8).toString("hex");
            callback(null, `${Date.now()}-${unique}-${safeName}`);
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

const uploadImage = multer({
    storage: makeStorage(IMAGE_DIR),
    fileFilter: makeFilter(IMAGE_MIME_TYPES, IMAGE_UPLOAD_MESSAGE),
    limits: { fileSize: 2 * 1024 * 1024, files: 1 }
}).single("file");

const uploadDocument = multer({
    storage: makeStorage(DOCUMENT_DIR),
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
    avatarPublicUrl,
    removeLocalAvatar,
    detectImageMime,
    IMAGE_UPLOAD_MESSAGE,
    AVATAR_DIR,
    UPLOAD_ROOT
};