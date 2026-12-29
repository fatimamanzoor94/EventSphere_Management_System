
const express = require("express");
const router = express.Router();

// Import Controller Functions
const {
    createReservation,
    getMyReservations,
    getExpoReservations,
    getOrganizerReservations,
    reviewReservation,
    cancelReservation
} = require("../controllers/boothReservationController");

// Import Middleware
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");


// ============================================
// BOOTH RESERVATION ROUTES
// ============================================

// 1. Create Booth Reservation (Exhibitor)
router.post(
    "/booth/:boothId",
    protect,
    authorizeRoles("Exhibitor"),
    createReservation
);

// 2. Get My Reservations (Exhibitor)
router.get(
    "/my",
    protect,
    authorizeRoles("Exhibitor"),
    getMyReservations
);

// 3. Get All Reservations of an Expo (Organizer)
router.get(
    "/expo/:expoId",
    protect,
    authorizeRoles("Organizer"),
    getExpoReservations
);

// All reservations for the organizer's expos (Organizer "All expos" mode).
router.get(
    "/",
    protect,
    authorizeRoles("Organizer"),
    getOrganizerReservations
);

// 4. Approve or Reject Reservation (Organizer)
router.patch(
    "/:reservationId/review",
    protect,
    authorizeRoles("Organizer"),
    reviewReservation
);

// 5. Cancel Reservation (Exhibitor)
router.patch(
    "/:reservationId/cancel",
    protect,
    authorizeRoles("Exhibitor"),
    cancelReservation
);


module.exports = router;
