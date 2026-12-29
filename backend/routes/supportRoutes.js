const express = require("express");
const router = express.Router();

const {
    createTicket,
    getMyTickets,
    getAllTickets,
    getTicketById,
    addTicketResponse,
    updateTicketStatus
} = require("../controllers/feedbackController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const { createTicketValidation } = require("../validators/support.validator");
const validateRequest = require("../middleware/validateRequest");

router.use(protect);

// Attendee/exhibitor/organizer ticket workflows
router.post("/", createTicketValidation, validateRequest, createTicket);
router.get("/mine", getMyTickets);
router.get("/:id", getTicketById);
router.post("/:id/responses", addTicketResponse);

// Admin-only management
router.get("/", authorizeRoles("Admin"), getAllTickets);
router.patch("/:id/status", authorizeRoles("Admin"), updateTicketStatus);

module.exports = router;
