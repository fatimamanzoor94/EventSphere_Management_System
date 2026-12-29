
const express = require("express");
const router = express.Router();

const {
    createProfile,
    getMyProfile,
    updateProfile,
    applyForExpo,
    getMyApplications,
    getExpoApplications,
    getOrganizerApplications,
    reviewApplication
} = require("../controllers/exhibitorController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// =====================================
// EXHIBITOR PROFILE ROUTES
// =====================================

router.post(
    "/profile",
    protect,
    authorizeRoles("Exhibitor"),
    createProfile
);

router.get(
    "/profile",
    protect,
    authorizeRoles("Exhibitor"),
    getMyProfile
);

router.put(
    "/profile",
    protect,
    authorizeRoles("Exhibitor"),
    updateProfile
);

// =====================================
// EXHIBITOR APPLICATION ROUTES
// =====================================

router.post(
    "/apply/:expoId",
    protect,
    authorizeRoles("Exhibitor"),
    applyForExpo
);

router.get(
    "/my-applications",
    protect,
    authorizeRoles("Exhibitor"),
    getMyApplications
);

// =====================================
// ORGANIZER APPLICATION ROUTES
// =====================================

router.get(
    "/expo/:expoId/applications",
    protect,
    authorizeRoles("Organizer"),
    getExpoApplications
);

// Alias matching the Organizer Applications panel URL.
router.get(
    "/applications/expo/:expoId",
    protect,
    authorizeRoles("Organizer"),
    getExpoApplications
);

// All applications for the organizer's expos (Organizer "All expos" mode).
router.get(
    "/applications",
    protect,
    authorizeRoles("Organizer"),
    getOrganizerApplications
);

router.patch(
    "/applications/:applicationId/review",
    protect,
    authorizeRoles("Organizer"),
    reviewApplication
);

module.exports = router;
