const {
    getRequestToken,
    authenticateToken,
    ensureJwtSecret,
    AUTH_MISSING
} = require("../utils/authToken");

// ============================================
// AUTHENTICATION MIDDLEWARE
// ============================================

const protect = async (req, res, next) => {
    try {
        // 1. Check JWT Secret
        try {
            ensureJwtSecret();
        } catch (error) {
            return res.status(error.statusCode || 500).json({
                success: false,
                message: "JWT configuration error."
            });
        }

        // 2. Get token from cookie (preferred) or Authorization header (fallback)
        const token = getRequestToken(req);

        // 3. Check whether token exists
        if (!token) {
            return res.status(401).json({
                success: false,
                message: AUTH_MISSING
            });
        }

        const result = await authenticateToken(token);
        if (!result.ok) {
            return res.status(result.status).json({
                success: false,
                message: result.message
            });
        }

        // Attach user information to request
        req.user = result.user;
        req.auth = { token: result.token, decoded: result.decoded };

        next();
    } catch (error) {
        next(error);
    }
};


// ============================================
// OPTIONAL AUTHENTICATION MIDDLEWARE
// ============================================

const optionalProtect = async (req, res, next) => {
    try {
        try {
            ensureJwtSecret();
        } catch (error) {
            return res.status(error.statusCode || 500).json({
                success: false,
                message: "JWT configuration error."
            });
        }

        const token = getRequestToken(req);

        // No token: continue as a public user
        if (!token) {
            return next();
        }

        const result = await authenticateToken(token);
        if (!result.ok) {
            return res.status(result.status).json({
                success: false,
                message: result.message
            });
        }

        req.user = result.user;
        req.auth = { token: result.token, decoded: result.decoded };

        next();
    } catch (error) {
        next(error);
    }
};


// ============================================
// EXPORT MIDDLEWARE
// ============================================

module.exports = {
    protect,
    optionalProtect
};
