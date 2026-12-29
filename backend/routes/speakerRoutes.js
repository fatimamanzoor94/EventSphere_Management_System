
const express = require("express");
const router = express.Router();

const {
    createSpeaker,
    getSpeakersByExpo,
    getSpeakerById,
    updateSpeaker,
    deleteSpeaker
} = require("../controllers/speakerController");

const {
    protect,
    optionalProtect
} = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// ============================================
// SPEAKER ROUTES
// ============================================

// Create Speaker (Organizer / Admin)
router.post(
    "/",
    protect,
    authorizeRoles("Organizer", "Admin"),
    createSpeaker
);

// Get all Speakers of an Expo (published expos are public)
router.get(
    "/expo/:expoId",
    optionalProtect,
    getSpeakersByExpo
);

// Get Single Speaker
router.get(
    "/:id",
    optionalProtect,
    getSpeakerById
);

// Update Speaker (Organizer / Admin)
router.put(
    "/:id",
    protect,
    authorizeRoles("Organizer", "Admin"),
    updateSpeaker
);

// Delete Speaker (Organizer / Admin)
router.delete(
    "/:id",
    protect,
    authorizeRoles("Organizer", "Admin"),
    deleteSpeaker
);

module.exports = router;
