
const express = require("express");
const router = express.Router();

const {
    registerSession,
    getMyRegistrations,
    cancelRegistration,
    cancelRegistrationBySession
} = require("../controllers/sessionRegistrationController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// Register for a Session
router.post(
    "/:sessionId/register",
    protect,
    authorizeRoles("Attendee"),
    registerSession
);

// Get My Session Registrations
router.get(
    "/my-registrations",
    protect,
    authorizeRoles("Attendee"),
    getMyRegistrations
);

// Cancel Session Registration
router.patch(
    "/:registrationId/cancel",
    protect,
    authorizeRoles("Attendee"),
    cancelRegistration
);

// Cancel Session Registration by session
router.patch(
    "/session/:sessionId/cancel",
    protect,
    authorizeRoles("Attendee"),
    cancelRegistrationBySession
);

module.exports = router;
