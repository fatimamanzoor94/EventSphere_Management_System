
const AppError = require("../utils/AppError");

// ============================================
// ROLE AUTHORIZATION MIDDLEWARE
// ============================================

const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {

        // Check authentication
        if (!req.user) {
            return next(
                new AppError(
                    "Authentication required. Please login first.",
                    401
                )
            );
        }

        // Check user role permission
        if (!allowedRoles.includes(req.user.role)) {
            return next(
                new AppError(
                    "Access denied. You do not have permission to access this resource.",
                    403
                )
            );
        }

        next();
    };
};

// ============================================
// EXPORT MIDDLEWARE
// ============================================

module.exports = authorizeRoles;
