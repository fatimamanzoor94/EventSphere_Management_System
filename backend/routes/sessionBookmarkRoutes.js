
const express = require("express");
const router = express.Router();

const {
    addBookmark,
    getMyBookmarks,
    removeBookmark
} = require("../controllers/sessionBookmarkController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// =====================================
// SESSION BOOKMARK ROUTES
// =====================================

// Add session bookmark
router.post(
    "/:sessionId",
    protect,
    authorizeRoles("Attendee"),
    addBookmark
);

// Get logged-in attendee's bookmarks
router.get(
    "/my-bookmarks",
    protect,
    authorizeRoles("Attendee"),
    getMyBookmarks
);

// Remove session bookmark
router.delete(
    "/:bookmarkId",
    protect,
    authorizeRoles("Attendee"),
    removeBookmark
);

module.exports = router;
