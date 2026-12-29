const express = require("express");

const router = express.Router();

const { exportVenue } = require("../controllers/venueExportController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// Export all halls and booths visible to the signed-in organizer/admin,
// filtered by the query parameters used by the venue workspace.
router.get(
    "/export",
    protect,
    authorizeRoles("Organizer", "Admin"),
    exportVenue
);

module.exports = router;
