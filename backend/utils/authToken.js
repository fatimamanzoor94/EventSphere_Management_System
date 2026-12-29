const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_CONFIG_ERROR = "JWT configuration error.";
const AUTH_MISSING = "Access denied. Please login first.";
const AUTH_INVALID = "Invalid or expired token. Please login again.";
const SESSION_ENDED = "Session has ended. Please login again.";
const USER_MISSING = "User no longer exists.";
const USER_INACTIVE = "Your account is inactive.";

const getCookieToken = (req) => {
    const token = req?.cookies?.eventsphere_token;
    return typeof token === "string" && token.trim() ? token.trim() : null;
};

const getBearerToken = (req) => {
    const authHeader = req?.headers?.authorization;
    if (!authHeader || typeof authHeader !== "string") {
        return null;
    }
    if (!authHeader.startsWith("Bearer ")) {
        return null;
    }
    const token = authHeader.split(" ")[1];
    return token && token.trim() ? token.trim() : null;
};

const getRequestToken = (req) => getCookieToken(req) || getBearerToken(req);

const isJwtError = (error) =>
    error?.name === "JsonWebTokenError" ||
    error?.name === "TokenExpiredError" ||
    error?.name === "NotBeforeError";

const ensureJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret || typeof secret !== "string" || secret.length < 32) {
        const error = new Error(JWT_CONFIG_ERROR);
        error.statusCode = 500;
        error.code = "JWT_CONFIG";
        throw error;
    }
    return secret;
};

const verifyJwt = (token) => jwt.verify(token, ensureJwtSecret());

const authenticateToken = async (token) => {
    if (!token) {
        return { ok: false, status: 401, message: AUTH_MISSING };
    }

    let decoded;
    try {
        decoded = verifyJwt(token);
    } catch (error) {
        if (isJwtError(error)) {
            return { ok: false, status: 401, message: AUTH_INVALID };
        }
        if (error?.code === "JWT_CONFIG") {
            return { ok: false, status: 500, message: JWT_CONFIG_ERROR };
        }
        throw error;
    }

    const user = await User.findById(decoded.id);
    if (!user) {
        return { ok: false, status: 401, message: USER_MISSING };
    }
    if (!user.isActive) {
        return { ok: false, status: 403, message: USER_INACTIVE };
    }
    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
        return { ok: false, status: 401, message: SESSION_ENDED };
    }

    return { ok: true, user, decoded, token };
};

module.exports = {
    getRequestToken,
    getCookieToken,
    getBearerToken,
    authenticateToken,
    ensureJwtSecret,
    isJwtError,
    JWT_CONFIG_ERROR,
    AUTH_MISSING,
    AUTH_INVALID
};
