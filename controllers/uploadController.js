const {
    uploadImage,
    uploadDocument,
    uploadAvatar,
    publicUrl,
    removeLocalAvatar,
    detectImageMime,
    IMAGE_UPLOAD_MESSAGE
} = require("../utils/upload");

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

const uploadProfileAvatar = [
    handleUpload(uploadAvatar, {
        field: "avatar",
        sizeErrorMessage: IMAGE_UPLOAD_MESSAGE,
        sizeStatusCode: 413
    }),
    rejectInvalidAvatar
];

const uploadSingleImage = [
    handleUpload(uploadImage, { sizeErrorMessage: IMAGE_UPLOAD_MESSAGE }),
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
            url: publicUrl(req.file),
            file: {
                originalName: req.file.originalname,
                mimetype: req.file.mimetype,
                size: req.file.size
            }
        });
    }
];

module.exports = {
    uploadProfileAvatar,
    uploadSingleImage,
    uploadSingleDocument
};
