
const express = require("express");
const router = express.Router();

const {
    registerForExpo,
    getMyExpoRegistrations,
    cancelExpoRegistration
} = require("../controllers/expoRegistrationController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// =====================================
// EXPO REGISTRATION ROUTES
// =====================================

// Register for an Expo
router.post(
    "/:expoId/register",
    protect,
    authorizeRoles("Attendee"),
    registerForExpo
);

// Get logged-in attendee's Expo registrations
router.get(
    "/my-registrations",
    protect,
    authorizeRoles("Attendee"),
    getMyExpoRegistrations
);

// Cancel Expo registration
router.patch(
    "/:registrationId/cancel",
    protect,
    authorizeRoles("Attendee"),
    cancelExpoRegistration
);

module.exports = router;
