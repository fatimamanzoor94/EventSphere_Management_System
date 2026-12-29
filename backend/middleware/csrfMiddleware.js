const getAllowedOrigins = () => {
    const defaultOrigins = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174"
    ];

    return [...new Set([
        ...defaultOrigins,
        ...String(process.env.CLIENT_URL || "").split(","),
        ...String(process.env.FRONTEND_URL || "").split(",")
    ])]
        .map((origin) => origin.trim())
        .filter(Boolean);
};

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const getRequestOrigin = (req) => {
    const origin = req.headers.origin;
    if (origin && typeof origin === "string") {
        return origin.trim();
    }
    const referer = req.headers.referer;
    if (referer && typeof referer === "string") {
        try {
            return new URL(referer).origin;
        } catch {
            return "";
        }
    }
    return "";
};

// CSRF protection for cookie-authenticated browser requests:
// - SameSite=Lax cookie limits cross-site state-changing requests.
// - This origin/referer check blocks cross-origin browser POSTs that still carry cookies.
// Requests with no Origin/Referer (non-browser clients like Postman/curl) are allowed,
// so Authorization: Bearer fallback remains usable.
const csrfProtection = (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) {
        return next();
    }

    const origin = getRequestOrigin(req);
    if (!origin) {
        return next();
    }

    const allowed = getAllowedOrigins();
    if (allowed.includes(origin)) {
        return next();
    }

    return res.status(403).json({
        success: false,
        message: "CSRF check failed. Origin is not allowed."
    });
};

module.exports = { csrfProtection, getAllowedOrigins };
