
const express = require("express");
const router = express.Router();

const {
    createSession,
    getSessionsByExpo,
    getOrganizerSessions,
    getSessionById,
    updateSession,
    deleteSession
} = require("../controllers/sessionController");

const {
    protect,
    optionalProtect
} = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// Create a new session
router.post(
    "/",
    protect,
    authorizeRoles("Organizer", "Admin"),
    createSession
);

// Get all sessions of an Expo (published expos are public)
router.get("/expo/:expoId", optionalProtect, getSessionsByExpo);

// Get all sessions for the organizer's expos ("All expos" mode).
router.get(
    "/",
    protect,
    authorizeRoles("Organizer"),
    getOrganizerSessions
);

// Get a single session
router.get("/:id", optionalProtect, getSessionById);

// Update a session
router.put(
    "/:id",
    protect,
    authorizeRoles("Organizer", "Admin"),
    updateSession
);

// Delete a session
router.delete(
    "/:id",
    protect,
    authorizeRoles("Organizer", "Admin"),
    deleteSession
);

module.exports = router;
