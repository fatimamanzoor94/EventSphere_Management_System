
const express = require("express");
const router = express.Router();

const {
    createExpo,
    getMyExpos,
    getExpoById,
    updateExpo,
    deleteExpo,
    publishExpo,
    unpublishExpo,
    searchExpos
} = require("../controllers/expoController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// =====================================
// PUBLIC SEARCH & FILTER EXPOS
// =====================================

router.get(
    "/search",
    searchExpos
);

// =====================================
// ORGANIZER ROUTES
// =====================================

// Create Expo (Organizer Only)
router.post(
    "/",
    protect,
    authorizeRoles("Organizer"),
    createExpo
);

// Get My Expos (Organizer Only)
router.get(
    "/my-expos",
    protect,
    authorizeRoles("Organizer"),
    getMyExpos
);

// Publish Expo (Organizer Only)
router.patch(
    "/:id/publish",
    protect,
    authorizeRoles("Organizer"),
    publishExpo
);

// Unpublish Expo (Organizer Only)
router.patch(
    "/:id/unpublish",
    protect,
    authorizeRoles("Organizer"),
    unpublishExpo
);

// Get Single Expo (Organizer Only)
router.get(
    "/:id",
    protect,
    authorizeRoles("Organizer"),
    getExpoById
);

// Update Expo (Organizer Only)
router.put(
    "/:id",
    protect,
    authorizeRoles("Organizer"),
    updateExpo
);

// Delete Expo (Organizer Only)
router.delete(
    "/:id",
    protect,
    authorizeRoles("Organizer"),
    deleteExpo
);

module.exports = router;
