
const AppError = require("../utils/AppError");

// ============================================
// GLOBAL ERROR HANDLER
// ============================================

const errorMiddleware = (err, req, res, next) => {
    let statusCode = err.statusCode || err.status || 500;
    let message = err.message || "Internal Server Error";

    // MongoDB duplicate key error
    if (err.code === 11000) {
        statusCode = 409;
        console.error("Duplicate key error:", {
            keyPattern: err.keyPattern,
            keyValue: err.keyValue
        });
        if (err.keyPattern?.ticketNumber) {
            message = "Could not generate a unique ticket number. Please try again.";
        } else {
            message = "A record with this value already exists.";
        }
    }

    // Body parser limit. The registration route uses a smaller 10kb limit.
    if (err.type === "entity.too.large" || err.status === 413) {
        statusCode = 413;
        message = String(req.originalUrl || "").includes("/auth/register")
            ? "Request body is too large. Maximum size is 10kb."
            : "Request body is too large.";
    }

    // Mongoose validation error
    if (err.name === "ValidationError") {
        statusCode = 400;
        message = Object.values(err.errors)
            .map((item) => item.message)
            .join(", ");
    }

    // Invalid MongoDB ObjectId
    if (err.name === "CastError") {
        statusCode = 400;
        message = "Invalid resource ID.";
    }

    // JWT errors
    if (
        err.name === "JsonWebTokenError" ||
        err.name === "TokenExpiredError" ||
        err.name === "NotBeforeError"
    ) {
        statusCode = 401;
        message = "Invalid or expired authentication token.";
    }

    // Rate limit error
    if (err.status === 429) {
        statusCode = 429;
        message = "Too many requests. Please try again later.";
    }

    // Log diagnostics without request bodies, raw tokens or password values.
    if (process.env.NODE_ENV !== "production") {
        const safeMessage = err.isOperational
            ? String(err.message || "").replace(
                /\b[0-9a-f]{32,64}\b|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/gi,
                "[redacted]"
            )
            : "[non-operational error]";

        console.error("Error:", {
            name: err.name,
            code: err.code,
            statusCode,
            message: safeMessage,
            keyPattern: err.keyPattern,
            keyValue: err.keyValue
        });
    }

    // Do not expose internal server errors in production
    if (statusCode >= 500 && process.env.NODE_ENV === "production") {
        message = "Internal Server Error.";
    }

    const response = {
        success: false,
        message,
        data: null,
        errors: null
    };

    // Operational field errors (for example duplicate email) are attached by
    // controllers that use AppError. Unknown error fields are never exposed.
    if (err.fieldErrors && typeof err.fieldErrors === "object") {
        response.errors = err.fieldErrors;
    }

    res.status(statusCode).json(response);
};

module.exports = errorMiddleware;
