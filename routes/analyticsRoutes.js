const express = require("express");
const router = express.Router();

const {
    getMyAnalytics,
    getOrganizerAnalytics,
    getExhibitorAnalytics,
    getAttendeeAnalytics,
    getAdminAnalytics
} = require("../controllers/analyticsController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

router.use(protect);

// Role-aware endpoint used by the dashboard shell.
router.get("/my", getMyAnalytics);

// Explicit endpoints kept separate so each dashboard can request only what
// it needs and so admins can inspect role-specific aggregates.
router.get("/organizer", authorizeRoles("Organizer", "Admin"), getOrganizerAnalytics);
router.get("/exhibitor", authorizeRoles("Exhibitor", "Admin"), getExhibitorAnalytics);
router.get("/attendee", authorizeRoles("Attendee", "Admin"), getAttendeeAnalytics);
router.get("/admin", authorizeRoles("Admin"), getAdminAnalytics);

module.exports = router;
