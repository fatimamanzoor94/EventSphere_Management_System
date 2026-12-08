
const express = require("express");
const router = express.Router();

// Import Booth Controller Functions
const {
    createBooth,
    bulkCreateBooths,
    listBooths,
    getBoothsByHall,
    getBoothById,
    updateBooth,
    deleteBooth
} = require("../controllers/boothController");

const {
    createBoothValidation,
    updateBoothValidation,
    bulkBoothValidation,
    listBoothValidation
} = require("../validators/booth.validator");
const validateRequest = require("../middleware/validateRequest");

// Import Authentication Middleware
const {
    protect,
    optionalProtect
} = require("../middleware/authMiddleware");

// Import Role Middleware
const authorizeRoles = require("../middleware/roleMiddleware");


// ============================================
// BOOTH ROUTES
// ============================================

// List booths across every expo the organizer can manage.
router.get(
    "/",
    protect,
    authorizeRoles("Organizer", "Admin"),
    listBoothValidation,
    validateRequest,
    listBooths
);

// Create new Booth
router.post(
    "/",
    protect,
    authorizeRoles("Organizer", "Admin"),
    createBoothValidation,
    validateRequest,
    createBooth
);

// Create several booths in one validated request.
router.post(
    "/bulk",
    protect,
    authorizeRoles("Organizer", "Admin"),
    bulkBoothValidation,
    validateRequest,
    bulkCreateBooths
);

// Get all Booths of a Hall (published expos are public)
router.get("/hall/:hallId", optionalProtect, getBoothsByHall);

// Get single Booth
router.get("/:id", optionalProtect, getBoothById);

// Update Booth
router.put(
    "/:id",
    protect,
    authorizeRoles("Organizer", "Admin"),
    updateBoothValidation,
    validateRequest,
    updateBooth
);

// Delete Booth
router.delete(
    "/:id",
    protect,
    authorizeRoles("Organizer", "Admin"),
    deleteBooth
);

module.exports = router;
