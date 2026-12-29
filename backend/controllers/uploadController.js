const path = require("path");
const fs = require("fs");
const {
    uploadImage,
    uploadDocument,
    uploadAvatar,
    publicUrl,
    documentApiUrl,
    removeLocalAvatar,
    detectImageMime,
    detectDocumentType,
    deleteUploadedFile,
    finalizeValidatedUpload,
    IMAGE_UPLOAD_MESSAGE,
    DOCUMENT_DIR
} = require("../utils/upload");
const ExhibitorProfile = require("../models/ExhibitorProfile");

const uploadErrorResponse = (message, field) => ({
    success: false,
    message,
    ...(field
        ? {
              data: null,
              errors: {
                  [field]: [message]
              }
          }
        : {})
});

const handleUpload = (middleware, options = {}) => (req, res, next) => {
    middleware(req, res, (error) => {
        if (error) {
            if (error.code === "LIMIT_FILE_SIZE") {
                const message =
                    options.sizeErrorMessage ||
                    "File is too large. Maximum allowed size is exceeded.";

                return res
                    .status(options.sizeStatusCode || 400)
                    .json(uploadErrorResponse(message, options.field));
            }

            return res
                .status(options.errorStatusCode || 400)
                .json(
                    uploadErrorResponse(
                        error.message || "File upload failed.",
                        options.field
                    )
                );
        }
        next();
    });
};

const rejectInvalidAvatar = (req, res, next) => {
    if (!req.file) {
        return next();
    }

    const detectedMime = detectImageMime(req.file.path);

    if (!detectedMime) {
        removeLocalAvatar(`/uploads/avatars/${req.file.filename}`, req);
        req.file = undefined;

        return res.status(400).json({
            success: false,
            message: IMAGE_UPLOAD_MESSAGE,
            data: null,
            errors: {
                avatar: [IMAGE_UPLOAD_MESSAGE]
            }
        });
    }

    req.file.mimetype = detectedMime;
    return next();
};

const rejectInvalidDocument = (req, res, next) => {
    if (!req.file) {
        return next();
    }

    const detected = detectDocumentType(req.file.path);
    if (!detected) {
        deleteUploadedFile(req.file);
        req.file = undefined;
        return res.status(400).json({
            success: false,
            message: "Invalid document file. Only genuine PDF, DOC, or DOCX files are allowed."
        });
    }

    // Reject mismatches: the detected signature must match an allowed type.
    // (Multer already filtered MIME; signature is the source of truth.)
    finalizeValidatedUpload(req.file, detected);
    return next();
};

const uploadProfileAvatar = [
    handleUpload(uploadAvatar, {
        field: "avatar",
        sizeErrorMessage: IMAGE_UPLOAD_MESSAGE,
        sizeStatusCode: 413
    }),
    rejectInvalidAvatar
];

const rejectInvalidImage = (req, res, next) => {
    if (!req.file) return next();
    const detectedMime = detectImageMime(req.file.path);
    if (!detectedMime) {
        deleteUploadedFile(req.file);
        req.file = undefined;
        return res.status(400).json({ success: false, message: IMAGE_UPLOAD_MESSAGE });
    }
    const expectedExt = detectedMime === "image/jpeg" ? ".jpg" : detectedMime === "image/png" ? ".png" : ".webp";
    finalizeValidatedUpload(req.file, { mime: detectedMime, ext: expectedExt });
    return next();
};

const uploadSingleImage = [
    handleUpload(uploadImage, { sizeErrorMessage: IMAGE_UPLOAD_MESSAGE }),
    rejectInvalidImage,
    (req, res) => {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "An image file is required."
            });
        }

        return res.status(201).json({
            success: true,
            message: "Image uploaded.",
            url: publicUrl(req.file, req),
            file: {
                originalName: req.file.originalname,
                mimetype: req.file.mimetype,
                size: req.file.size
            }
        });
    }
];

const uploadSingleDocument = [
    handleUpload(uploadDocument),
    rejectInvalidDocument,
    (req, res) => {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "A document file is required."
            });
        }

        return res.status(201).json({
            success: true,
            message: "Document uploaded.",
            // Private: return authenticated API URL (not a public /uploads path).
            url: documentApiUrl(req.file),
            file: {
                originalName: req.file.originalname,
                mimetype: req.file.mimetype,
                size: req.file.size
            }
        });
    }
];

const safeDocumentPath = (filename) => {
    const base = path.basename(String(filename || ""));
    if (!base || base !== String(filename || "")) return null;
    if (!/^[a-zA-Z0-9._-]+$/.test(base)) return null;
    const full = path.resolve(DOCUMENT_DIR, base);
    const root = path.resolve(DOCUMENT_DIR);
    if (!full.startsWith(root + path.sep)) return null;
    return { base, full };
};

const getDocumentFilenameFromValue = (value) => {
    if (typeof value !== "string" || !value.trim()) return null;
    const raw = value.trim();
    try {
        if (/^https?:\/\//i.test(raw)) {
            const u = new URL(raw);
            return path.basename(u.pathname || "");
        }
    } catch {
        // fall through
    }
    // handles /uploads/documents/x, /api/v1/uploads/document/x, or plain filename
    const cleaned = raw.split("?")[0].split("#")[0];
    return path.basename(cleaned);
};

const canAccessDocument = async (user, filename) => {
    if (!user) return false;
    if (user.role === "Admin") return true;

    // Owner exhibitor: profile contains this document.
    if (user.role === "Exhibitor") {
        const profile = await ExhibitorProfile.findOne({ user: user._id }).select("documents").lean();
        const docs = Array.isArray(profile?.documents) ? profile.documents : [];
        return docs.some((d) => getDocumentFilenameFromValue(d) === filename);
    }

    // Organizer: may access documents of exhibitors who applied to an expo they own.
    if (user.role === "Organizer") {
        const Expo = require("../models/Expo");
        const ExpoApplication = require("../models/ExpoApplication");
        const profiles = await ExhibitorProfile.find({ documents: { $exists: true, $ne: [] } }).select("user documents").lean();
        const owner = profiles.find((p) => (p.documents || []).some((d) => getDocumentFilenameFromValue(d) === filename));
        if (!owner?.user) return false;
        const expoIds = await Expo.find({ organizer: user._id }).distinct("_id");
        if (!expoIds.length) return false;
        const app = await ExpoApplication.findOne({ exhibitor: owner.user, expo: { $in: expoIds } }).select("_id").lean();
        return Boolean(app);
    }

    return false;
};

const downloadDocument = async (req, res) => {
    const safe = safeDocumentPath(req.params.filename);
    if (!safe) {
        return res.status(400).json({ success: false, message: "Invalid document name." });
    }

    const allowed = await canAccessDocument(req.user, safe.base);
    if (!allowed) {
        return res.status(403).json({ success: false, message: "You do not have access to this document." });
    }

    if (!fs.existsSync(safe.full)) {
        return res.status(404).json({ success: false, message: "Document not found." });
    }

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `inline; filename="${safe.base}"`);
    return res.sendFile(safe.full);
};

module.exports = {
    uploadProfileAvatar,
    uploadSingleImage,
    uploadSingleDocument,
    downloadDocument
};



