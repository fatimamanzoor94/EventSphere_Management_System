const express = require("express");
const router = express.Router();

const {
    getParticipants,
    getConversations,
    createConversation,
    getMessages,
    sendMessage,
    markConversationRead,
    getMessageUnreadCount
} = require("../controllers/messagingController");
const { protect } = require("../middleware/authMiddleware");

router.use(protect);

router.get("/participants", getParticipants);
router.get("/unread-count", getMessageUnreadCount);
router.get("/conversations", getConversations);
router.post("/conversations", createConversation);
router.get("/conversations/:conversationId/messages", getMessages);
router.post("/conversations/:conversationId/messages", sendMessage);
router.patch("/conversations/:conversationId/read", markConversationRead);

module.exports = router;
