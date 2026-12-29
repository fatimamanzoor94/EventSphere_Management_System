const dns = require("node:dns");

// MongoDB SRV lookup can be forced for environments with broken local DNS.
// Set DNS_SERVERS as a comma-separated list (e.g. "8.8.8.8,8.8.4.4").
const dnsServers = String(process.env.DNS_SERVERS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
if (dnsServers.length > 0) {
    dns.setServers(dnsServers);
}

require("dotenv").config();

const http = require("node:http");
const path = require("node:path");

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");

const mongoSanitize = require("express-mongo-sanitize");
const xss = require("xss");
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

const connectDB = require("./config/db");
const { initSocket } = require("./utils/socket");
const { startReminderScheduler } = require("./utils/reminderScheduler");
const { verifyEmailService } = require("./utils/sendEmail");
const { UPLOAD_ROOT } = require("./utils/upload");
const { csrfProtection } = require("./middleware/csrfMiddleware");
const { ensureJwtSecret } = require("./utils/authToken");

// Routes
const authRoutes = require("./routes/authRoutes");
const expoRoutes = require("./routes/expoRoutes");
const exhibitorRoutes = require("./routes/exhibitorRoutes");
const hallRoutes = require("./routes/hallRoutes");
const boothRoutes = require("./routes/boothRoutes");
const venueRoutes = require("./routes/venueRoutes");
const boothReservationRoutes = require("./routes/boothReservationRoutes");
const floorPlanRoutes = require("./routes/floorPlanRoutes");
const speakerRoutes = require("./routes/speakerRoutes");
const sessionRoutes = require("./routes/sessionRoutes");
const sessionRegistrationRoutes = require("./routes/sessionRegistrationRoutes");
const sessionBookmarkRoutes = require("./routes/sessionBookmarkRoutes");
const expoRegistrationRoutes = require("./routes/expoRegistrationRoutes");
const publicRoutes = require("./routes/publicRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const messagingRoutes = require("./routes/messagingRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const supportRoutes = require("./routes/supportRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const adminRoutes = require("./routes/adminRoutes");
const uploadRoutes = require("./routes/uploadRoutes");

// Centralized error handler
const globalErrorHandler = require("./middleware/errorMiddleware");

const app = express();

// Trust proxy only if your hosting provider uses a reverse proxy.
// Set TRUST_PROXY=true in production if required by your host.
if (process.env.TRUST_PROXY === "true") {
    app.set("trust proxy", 1);
}

// ============================================
// CORS CONFIGURATION
// ============================================

const defaultOrigins = [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174"
];

const allowedOrigins = [...new Set([
    ...defaultOrigins,
    ...String(process.env.CLIENT_URL || "")
        .split(","),
    ...String(process.env.FRONTEND_URL || "")
        .split(",")
])]
    .map(origin => origin.trim())
    .filter(Boolean);

const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests without an Origin header, such as Postman
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error("This origin is not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Retry-After"]
};

// ============================================
// RATE LIMITERS
// ============================================

const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests. Please try again later."
    }
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many authentication attempts. Please try again later."
    }
});

const sendRateLimitResponse = (req, res, next, options) => {
    const resetAt = req.rateLimit?.resetTime
        ? new Date(req.rateLimit.resetTime).getTime()
        : NaN;
    const remainingSeconds = Number.isFinite(resetAt)
        ? Math.ceil((resetAt - Date.now()) / 1000)
        : Math.ceil(options.windowMs / 1000);

    res.setHeader("Retry-After", Math.max(1, remainingSeconds).toString());

    return res.status(options.statusCode).json(options.message);
};

// Registration has its own limits; login/reset flows keep the old limiter.
// Production stays strict; development and automated tests get a higher budget.
// In development only failed attempts count so local testing is not blocked by
// successful registrations.
const isProduction = process.env.NODE_ENV === "production";
const configuredRegisterLimit = Number.parseInt(
    process.env.REGISTER_RATE_LIMIT || "",
    10
);
const defaultRegisterLimit =
    isProduction || process.env.NODE_ENV === "test" ? 5 : 100;
const registerLimit =
    Number.isInteger(configuredRegisterLimit) && configuredRegisterLimit > 0
        ? configuredRegisterLimit
        : defaultRegisterLimit;

const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: registerLimit,
    skipSuccessfulRequests: process.env.NODE_ENV === "development",
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: sendRateLimitResponse,
    message: {
        success: false,
        message: "Too many registration attempts. Please try again later."
    }
});

const registerEmailLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 3,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: sendRateLimitResponse,
    keyGenerator: (req) => {
        const email =
            typeof req.body?.email === "string"
                ? req.body.email.trim().toLowerCase()
                : "";

        if (email) {
            return `email:${email}`;
        }

        return `ip:${ipKeyGenerator(req.ip || "unknown")}`;
    },
    message: {
        success: false,
        message:
            "Too many registration attempts for this email. Please try again later."
    }
});

// ============================================
// NOSQL INJECTION SANITIZATION
// ============================================

// express-mongo-sanitize@2 assigns to req.query, which is read-only in
// Express 5 / Node 26. Use its exported `sanitize` helper and mutate the
// query object in place instead of replacing it.
const mongoSanitizeOptions = { replaceWith: "_" };

const noSqlProtection = (req, res, next) => {
    if (req.body && typeof req.body === "object") {
        req.body = mongoSanitize.sanitize(req.body, mongoSanitizeOptions);
    }

    if (req.params && typeof req.params === "object") {
        req.params = mongoSanitize.sanitize(req.params, mongoSanitizeOptions);
    }

    if (req.query && typeof req.query === "object") {
        const cleanQuery = mongoSanitize.sanitize(
            req.query,
            mongoSanitizeOptions
        );

        for (const key of Object.keys(req.query)) {
            delete req.query[key];
        }
        Object.assign(req.query, cleanQuery);
    }

    next();
};

// ============================================
// XSS SANITIZATION
// ============================================

// Password-like values must stay byte-for-byte intact; encoding characters
// such as "<" here would make the stored hash differ from what the user typed.
const passwordFields = new Set([
    "password",
    "confirmPassword",
    "currentPassword",
    "newPassword"
]);

const sanitizeXSS = (value, key = "") => {
    if (passwordFields.has(key)) {
        return value;
    }

    if (typeof value === "string") {
        return xss(value);
    }

    if (Array.isArray(value)) {
        return value.map(item => sanitizeXSS(item, key));
    }

    if (value && typeof value === "object") {
        const sanitizedObject = {};

        for (const childKey of Object.keys(value)) {
            sanitizedObject[childKey] = sanitizeXSS(value[childKey], childKey);
        }

        return sanitizedObject;
    }

    return value;
};

const xssProtection = (req, res, next) => {
    if (req.body && typeof req.body === "object") {
        req.body = sanitizeXSS(req.body);
    }

    next();
};

// Morgan must never print raw verification/reset tokens from the URL.
const sanitizeLogUrl = (url) => {
    const pathname = String(url || "").split("?")[0];

    return pathname
        .replace(
            /\/(verify-email|reset-password|resend-verification)(?:\/[^\/]+)?/gi,
            "/$1/:token"
        )
        .replace(/\/(invite|invitation)(?:\/[^\/]+)?/gi, "/$1/:token");
};

morgan.token("safeUrl", (req) => sanitizeLogUrl(req.originalUrl || req.url));

// ============================================
// GLOBAL MIDDLEWARE
// ============================================

app.use(helmet());

app.use(cors(corsOptions));

// Registration accepts only the small form payload. This parser must run
// before the global parser so oversized bodies are rejected at 10kb.
app.use("/api/v1/auth/register", express.json({ limit: "10kb" }));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use(cookieParser());

// Uploaded files: public images/avatars are served read-only.
// Private documents (exhibitor applications) are NOT publicly served;
// they require authenticated download via /api/v1/uploads/document/:filename.
app.use(
    "/uploads",
    (req, res, next) => {
        const p = String(req.path || "");
        if (p.startsWith("/documents/") || p === "/documents") {
            return res.status(404).json({ success: false, message: "Not found." });
        }
        return next();
    },
    express.static(UPLOAD_ROOT, {
        dotfiles: "deny",
        index: false,
        maxAge: "1h",
        setHeaders: (res) => {
            res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
            res.setHeader("X-Content-Type-Options", "nosniff");
        }
    })
);

// NoSQL injection protection
app.use(noSqlProtection);

// XSS protection
app.use(xssProtection);

// CSRF protection for cookie-authenticated browser requests (Origin/Referer check
// on state-changing methods). Non-browser clients without Origin are allowed so
// Postman / Bearer-token flows keep working.
app.use("/api/v1", csrfProtection);

// Logging (token-bearing path segments are redacted)
app.use(
    morgan(
        process.env.NODE_ENV === "production"
            ? ":remote-addr - :method :safeUrl :status :response-time ms"
            : ":method :safeUrl :status :response-time ms"
    )
);

// General API rate limit
app.use("/api/v1", generalLimiter);

// Authentication rate limit — only credential endpoints. Session checks
// (`/me`) and logout must never be throttled by the login limiter.
const limitedAuthPaths = new Set([
    "/login",
    "/forgot-password",
    "/resend-verification"
]);

const selectiveAuthLimiter = (req, res, next) => {
    const path = req.path.replace(/\/$/, "");

    if (
        limitedAuthPaths.has(path) ||
        path === "/reset-password" ||
        path.startsWith("/reset-password/")
    ) {
        return authLimiter(req, res, next);
    }

    return next();
};

app.use("/api/v1/auth", selectiveAuthLimiter);

// Dedicated registration throttles (IP + email), independent of login.
app.use("/api/v1/auth/register", registerLimiter, registerEmailLimiter);

// ============================================
// HEALTH CHECK
// ============================================

app.get("/api/v1/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "EventSphere Backend is running!",
        environment: process.env.NODE_ENV || "development"
    });
});

// ============================================
// API ROUTES
// ============================================

// On Vercel there is no long-running startup, so connect on demand.
let dbPromise;
if (process.env.VERCEL) {
    app.use("/api/v1", async (req, res, next) => {
        try {
            ensureJwtSecret();
            dbPromise = dbPromise || connectDB();
            await dbPromise;
            next();
        } catch (error) {
            dbPromise = undefined;
            next(error);
        }
    });
}

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/expos", expoRoutes);
app.use("/api/v1/exhibitors", exhibitorRoutes);
app.use("/api/v1/halls", hallRoutes);
app.use("/api/v1/booths", boothRoutes);
app.use("/api/v1/venue", venueRoutes);
app.use("/api/v1/booth-reservations", boothReservationRoutes);
// Alias matching the Organizer Reservations panel URL.
app.use("/api/v1/reservations", boothReservationRoutes);
app.use("/api/v1/floor-plans", floorPlanRoutes);
app.use("/api/v1/speakers", speakerRoutes);
app.use("/api/v1/sessions", sessionRoutes);
app.use("/api/v1/session-registrations", sessionRegistrationRoutes);
app.use("/api/v1/session-bookmarks", sessionBookmarkRoutes);
app.use("/api/v1/expo-registrations", expoRegistrationRoutes);
app.use("/api/v1/public", publicRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/messaging", messagingRoutes);
app.use("/api/v1/feedback", feedbackRoutes);
app.use("/api/v1/support", supportRoutes);
app.use("/api/v1/analytics", analyticsRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/uploads", uploadRoutes);

// ============================================
// 404 HANDLER
// ============================================

app.use((req, res, next) => {
    const AppError = require("./utils/AppError");

    next(new AppError(`Route not found: ${req.originalUrl}`, 404));
});

// ============================================
// GLOBAL ERROR HANDLER
// ============================================

app.use(globalErrorHandler);

// ============================================
// START SERVER
// ============================================

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        // Fail fast on unsafe/missing JWT configuration.
        ensureJwtSecret();

        await connectDB();

        const httpServer = http.createServer(app);

        // Authenticated real-time channel for notifications and messaging.
        initSocket(httpServer);

        httpServer.listen(PORT, () => {
            console.log("------------------------------------");
            console.log("EventSphere Backend Started!");
            console.log(`Server running on port ${PORT}`);
            console.log(`Health Check: http://localhost:${PORT}/api/v1/health`);
            console.log("------------------------------------");
        });

        // Verify SMTP once at startup without blocking the HTTP listener.
        verifyEmailService();

        // Session reminders are processed in the background. Best-effort:
        // failures are logged by the scheduler and never stop the server.
        startReminderScheduler();
    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

if (process.env.VERCEL) {
    module.exports = app;
} else {
    startServer();
}