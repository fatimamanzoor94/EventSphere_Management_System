
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// ============================================
// AUTHENTICATION MIDDLEWARE
// ============================================

const protect = async (req, res, next) => {
    try {
        // 1. Check JWT Secret
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "JWT configuration error."
            });
        }

        // 2. Get token from Authorization header
        const authHeader = req.headers.authorization;

        // 3. Check whether token exists
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Please login first."
            });
        }

        // 4. Extract token
        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is missing."
            });
        }

        // 5. Verify JWT token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // 6. Find user from MongoDB
        const user = await User.findById(decoded.id);

        // 7. Check whether user exists
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User no longer exists."
            });
        }

        // 8. Check whether account is active
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive."
            });
        }

        // 9. Reject tokens invalidated by logout or password change
        if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
            return res.status(401).json({
                success: false,
                message: "Session has ended. Please login again."
            });
        }

        // 10. Attach user information to request
        req.user = user;

        // 10. Continue
        next();

    } catch (error) {
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError" ||
            error.name === "NotBeforeError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token. Please login again."
            });
        }

        next(error);
    }
};


// ============================================
// OPTIONAL AUTHENTICATION MIDDLEWARE
// ============================================

const optionalProtect = async (req, res, next) => {
    try {
        // Check JWT Secret
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "JWT configuration error."
            });
        }

        const authHeader = req.headers.authorization;

        // No token: continue as a public user
        if (!authHeader) {
            return next();
        }

        if (!authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Invalid authorization format."
            });
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is missing."
            });
        }

        // Verify JWT token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Find user
        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User no longer exists."
            });
        }

        // Check account status
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive."
            });
        }

        // Reject tokens invalidated by logout or password change
        if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
            return res.status(401).json({
                success: false,
                message: "Session has ended. Please login again."
            });
        }

        // Attach user to request
        req.user = user;

        next();

    } catch (error) {
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError" ||
            error.name === "NotBeforeError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token. Please login again."
            });
        }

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
