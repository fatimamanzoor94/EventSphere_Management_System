const express = require("express");
const router = express.Router();

const {
    createFeedback,
    getAllFeedback,
    exportFeedback,
    reviewFeedback,
    bulkReviewFeedback
} = require("../controllers/feedbackController");
const { optionalProtect, protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// Public feedback submission (authenticated users are attributed automatically)
router.post("/", optionalProtect, createFeedback);

// Admin moderation
router.get("/", protect, authorizeRoles("Admin"), getAllFeedback);
router.get("/export", protect, authorizeRoles("Admin"), exportFeedback);
router.patch("/bulk/review", protect, authorizeRoles("Admin"), bulkReviewFeedback);
router.patch("/:id/review", protect, authorizeRoles("Admin"), reviewFeedback);

module.exports = router;
