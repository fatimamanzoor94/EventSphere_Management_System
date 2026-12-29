
const express = require("express");

const router = express.Router();

const {
    createHall,
    listHalls,
    getHallsByExpo,
    getHallById,
    updateHall,
    deleteHall
} = require("../controllers/hallController");

const {
    createHallValidation,
    updateHallValidation,
    listHallValidation
} = require("../validators/hall.validator");
const validateRequest = require("../middleware/validateRequest");

const {
    protect,
    optionalProtect
} = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");


// ============================================
// HALL ROUTES
// ============================================

// List halls across every expo the organizer can manage.
router.get(
    "/",
    protect,
    authorizeRoles("Organizer", "Admin"),
    listHallValidation,
    validateRequest,
    listHalls
);

// Create new Hall (Organizer only)
router.post(
    "/",
    protect,
    authorizeRoles("Organizer", "Admin"),
    createHallValidation,
    validateRequest,
    createHall
);

// Get all Halls of an Expo (published expos are public)
router.get(
    "/expo/:expoId",
    optionalProtect,
    getHallsByExpo
);

// Get single Hall
router.get(
    "/:id",
    optionalProtect,
    getHallById
);

// Update Hall (Organizer only)
router.put(
    "/:id",
    protect,
    authorizeRoles("Organizer", "Admin"),
    updateHallValidation,
    validateRequest,
    updateHall
);

// Delete Hall (Organizer only)
router.delete(
    "/:id",
    protect,
    authorizeRoles("Organizer", "Admin"),
    deleteHall
);


module.exports = router;
