
const express = require("express");
const router = express.Router();

// =====================================
// IMPORT AUTHENTICATION CONTROLLERS
// =====================================

const {
    register,
    login,
    getMe,
    logout,
    verifyEmail,
    resendVerification,
    updateMyProfile,
    updateConsent,
    getConsentRecords,
    requestAccountAction,
    forgotPassword,
    resetPassword
} = require("../controllers/authController");

// =====================================
// IMPORT MIDDLEWARE
// =====================================

const { protect, optionalProtect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const validateRequest = require("../middleware/validateRequest");
const { registerValidation, updateProfileValidation } = require("../validators/auth.validator");
const { uploadProfileAvatar } = require("../controllers/uploadController");


// =====================================
// PUBLIC AUTHENTICATION ROUTES
// =====================================

// User Registration
router.post("/register", registerValidation, validateRequest, register);

// User Login
router.post("/login", login);

// Forgot Password
router.post("/forgot-password", forgotPassword);

// Reset Password
router.post("/reset-password/:token", resetPassword);

// Email Verification (token from the verification link)
router.get("/verify-email/:token", verifyEmail);


// =====================================
// PROTECTED ROUTES
// =====================================

router.get("/me", protect, getMe);
router.post("/logout", protect, logout);
router.post("/resend-verification", optionalProtect, resendVerification);
router.put(
    "/profile",
    protect,
    uploadProfileAvatar,
    updateProfileValidation,
    validateRequest,
    updateMyProfile
);
router.put("/consent", protect, updateConsent);
router.get("/consent-records", protect, getConsentRecords);
router.post("/account-request", protect, requestAccountAction);

// Test Organizer Access
router.get(
    "/test-organizer-access",
    protect,
    authorizeRoles("Organizer"),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Organizer access granted!",
            user: {
                id: req.user._id,
                fullName: req.user.fullName,
                email: req.user.email,
                role: req.user.role
            }
        });
    }
);


// =====================================
// TEST ADMIN ACCESS
// =====================================

router.get(
    "/test-admin-access",
    protect,
    authorizeRoles("Admin"),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Admin access granted!",
            user: {
                id: req.user._id,
                fullName: req.user.fullName,
                email: req.user.email,
                role: req.user.role
            }
        });
    }
);


// =====================================
// EXPORT ROUTER
// =====================================

module.exports = router;
