
const express = require("express");
const router = express.Router();

// =====================================
// IMPORT FLOOR PLAN CONTROLLERS
// =====================================

const {
    createFloorPlan,
    getFloorPlanByExpo,
    updateFloorPlan,
    publishFloorPlan,
    deleteFloorPlan
} = require("../controllers/floorPlanController");

// =====================================
// IMPORT MIDDLEWARE
// =====================================

const {
    protect,
    optionalProtect
} = require("../middleware/authMiddleware");

const authorizeRoles = require("../middleware/roleMiddleware");

// =====================================
// FLOOR PLAN ROUTES
// =====================================

// Create Floor Plan
router.post(
    "/expo/:expoId",
    protect,
    authorizeRoles("Organizer"),
    createFloorPlan
);

// Get Floor Plan by Expo
// Public users can access Published plans.
// Organizers can also access their own Draft plans.
router.get(
    "/expo/:expoId",
    optionalProtect,
    getFloorPlanByExpo
);

// Update Floor Plan
router.patch(
    "/:floorPlanId",
    protect,
    authorizeRoles("Organizer"),
    updateFloorPlan
);

// Publish Floor Plan
router.patch(
    "/:floorPlanId/publish",
    protect,
    authorizeRoles("Organizer"),
    publishFloorPlan
);

// Delete Floor Plan
router.delete(
    "/:floorPlanId",
    protect,
    authorizeRoles("Organizer"),
    deleteFloorPlan
);

// =====================================
// EXPORT ROUTER
// =====================================

module.exports = router;
