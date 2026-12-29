const mongoose = require("mongoose");

const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const User = require("../models/User");
const Expo = require("../models/Expo");
const {
    createNotification,
    getUnreadNotificationCount
} = require("../utils/notify");
const { emitToUser } = require("../utils/socket");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

const isParticipant = (conversation, userId) =>
    conversation.participants.some(
        (participant) => String(participant) === String(userId)
    );

const countUnreadMessages = (userId) =>
    Message.countDocuments({ recipient: userId, isRead: false });

const messageNotificationLink = (conversationId) =>
    `/dashboard/messages?conversation=${encodeURIComponent(String(conversationId))}`;

const mergeNotificationData = (value) =>
    value && typeof value === "object" && !Array.isArray(value)
        ? { ...value }
        : {};

// ============================================
// PARTICIPANT DIRECTORY
// ============================================

/**
 * Safe, authenticated directory used to start a conversation. Only public
 * profile fields are returned — never emails, password hashes or tokens.
 */
const getParticipants = async (req, res, next) => {
    try {
        const filter = {
            isActive: true,
            _id: { $ne: req.user._id }
        };

        if (req.query.role) {
            filter.role = String(req.query.role).slice(0, 40);
        }

        if (req.query.search) {
            const escaped = String(req.query.search).replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );
            filter.fullName = new RegExp(escaped, "i");
        }

        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);

        const participants = await User.find(filter)
            .select("fullName role organization")
            .sort({ fullName: 1 })
            .limit(limit);

        return res.status(200).json({
            success: true,
            count: participants.length,
            participants
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// CONVERSATIONS
// ============================================

const getConversations = async (req, res, next) => {
    try {
        const conversations = await Conversation.find({
            participants: req.user._id
        })
            .populate("participants", "fullName role avatar")
            .populate("expo", "title")
            .sort({ lastMessageAt: -1, createdAt: -1 });

        const lastMessages = await Message.aggregate([
            {
                $match: {
                    conversation: { $in: conversations.map((c) => c._id) }
                }
            },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: "$conversation",
                    body: { $first: "$body" },
                    sender: { $first: "$sender" },
                    createdAt: { $first: "$createdAt" }
                }
            }
        ]);

        const messageMap = new Map(
            lastMessages.map((item) => [String(item._id), item])
        );

        const unread = await Message.aggregate([
            {
                $match: {
                    recipient: req.user._id,
                    isRead: false
                }
            },
            {
                $group: {
                    _id: "$conversation",
                    count: { $sum: 1 }
                }
            }
        ]);
        const unreadMap = new Map(
            unread.map((item) => [String(item._id), item.count])
        );

        const result = conversations.map((conversation) => ({
            ...conversation.toObject(),
            otherParticipant: conversation.participants.find(
                (participant) => String(participant._id) !== String(req.user._id)
            ),
            lastMessage: messageMap.get(String(conversation._id)) || null,
            unreadCount: unreadMap.get(String(conversation._id)) || 0
        }));

        return res.status(200).json({
            success: true,
            count: result.length,
            conversations: result
        });
    } catch (error) {
        next(error);
    }
};

const createConversation = async (req, res, next) => {
    try {
        const { participantId, expo, subject } = req.body;

        if (!isValidId(participantId)) {
            return res.status(400).json({
                success: false,
                message: "A valid participant ID is required."
            });
        }

        if (String(participantId) === String(req.user._id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot start a conversation with yourself."
            });
        }

        const otherUser = await User.findById(participantId).select(
            "fullName role isActive"
        );

        if (!otherUser || !otherUser.isActive) {
            return res.status(404).json({
                success: false,
                message: "Participant not found."
            });
        }

        let expoId = null;

        if (expo) {
            if (!isValidId(expo)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Expo ID."
                });
            }
            const existingExpo = await Expo.findById(expo).select("_id");
            if (!existingExpo) {
                return res.status(404).json({
                    success: false,
                    message: "Expo not found."
                });
            }
            expoId = existingExpo._id;
        }

        // Reuse an existing conversation between the same two users for the
        // same expo context instead of creating duplicates.
        const existing = await Conversation.findOne({
            participants: { $all: [req.user._id, otherUser._id] },
            expo: expoId
        });

        if (existing) {
            return res.status(200).json({
                success: true,
                message: "Conversation already exists.",
                conversation: existing,
                reused: true
            });
        }

        const conversation = await Conversation.create({
            participants: [req.user._id, otherUser._id],
            expo: expoId,
            subject: String(subject || "").slice(0, 150),
            lastMessageAt: null
        });

        return res.status(201).json({
            success: true,
            message: "Conversation created.",
            conversation,
            reused: false
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// MESSAGES
// ============================================

const getMessages = async (req, res, next) => {
    try {
        if (!isValidId(req.params.conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        const conversation = await Conversation.findById(
            req.params.conversationId
        );

        if (!conversation || !isParticipant(conversation, req.user._id)) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
        const skip = (page - 1) * limit;

        const [messages, total] = await Promise.all([
            Message.find({ conversation: conversation._id })
                .populate("sender", "fullName role avatar")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Message.countDocuments({ conversation: conversation._id })
        ]);

        return res.status(200).json({
            success: true,
            total,
            pagination: {
                currentPage: page,
                limit,
                totalPages: Math.ceil(total / limit)
            },
            messages: messages.reverse()
        });
    } catch (error) {
        next(error);
    }
};

const sendMessage = async (req, res, next) => {
    try {
        if (!isValidId(req.params.conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        const body = typeof req.body.body === "string" ? req.body.body.trim() : "";

        if (!body) {
            return res.status(400).json({
                success: false,
                message: "Message body is required."
            });
        }

        const conversation = await Conversation.findById(
            req.params.conversationId
        );

        if (!conversation || !isParticipant(conversation, req.user._id)) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        const recipient = conversation.participants.find(
            (participant) => String(participant) !== String(req.user._id)
        );

        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            recipient,
            body: body.slice(0, 4000)
        });

        conversation.lastMessageAt = message.createdAt;
        await conversation.save();

        const link = messageNotificationLink(conversation._id);
        const unreadCount = await countUnreadMessages(recipient);

        const payload = {
            id: message._id,
            conversationId: conversation._id,
            body: message.body,
            sender: {
                id: req.user._id,
                fullName: req.user.fullName,
                role: req.user.role
            },
            createdAt: message.createdAt,
            unreadCount
        };

        emitToUser(recipient, "message:new", payload);

        /*
         * Keep one unread message notification per thread. Repeated messages
         * refresh the existing notification instead of stacking duplicates.
         * Old notifications without messageCount are treated as a count of 1.
         */
        const existingNotification = await Notification.findOne({
            recipient,
            type: "NewMessage",
            isRead: false,
            "data.conversationId": conversation._id
        }).sort({ createdAt: -1 });

        const preview = body.slice(0, 200);

        if (existingNotification) {
            const previousCount = Number(existingNotification.data?.messageCount);
            const messageCount =
                Number.isFinite(previousCount) && previousCount > 0
                    ? previousCount + 1
                    : 2;
            const data = {
                ...mergeNotificationData(existingNotification.data),
                conversationId: conversation._id,
                messageId: message._id,
                senderId: req.user._id,
                expoId: conversation.expo || null,
                messageCount,
                link
            };
            const title = `${messageCount} new messages from ${req.user.fullName}`;

            const notification = await Notification.findOneAndUpdate(
                { _id: existingNotification._id, recipient },
                {
                    $set: {
                        title,
                        message: preview,
                        data,
                        createdAt: new Date(),
                        readAt: null
                    }
                },
                { returnDocument: "after" }
            );

            const notificationUnreadCount = await getUnreadNotificationCount(recipient);

            emitToUser(recipient, "notification:new", {
                id: notification._id,
                type: notification.type,
                title,
                message: preview,
                data,
                isRead: false,
                createdAt: notification.createdAt,
                unreadCount: notificationUnreadCount
            });
        } else {
            await createNotification({
                recipient,
                type: "NewMessage",
                title: `New message from ${req.user.fullName}`,
                message: preview,
                data: {
                    conversationId: conversation._id,
                    messageId: message._id,
                    senderId: req.user._id,
                    expoId: conversation.expo || null,
                    messageCount: 1,
                    link
                }
            });
        }

        return res.status(201).json({
            success: true,
            message: "Message sent.",
            data: payload
        });
    } catch (error) {
        next(error);
    }
};

const markConversationRead = async (req, res, next) => {
    try {
        if (!isValidId(req.params.conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        const conversation = await Conversation.findById(
            req.params.conversationId
        );

        if (!conversation || !isParticipant(conversation, req.user._id)) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        const result = await Message.updateMany(
            {
                conversation: conversation._id,
                recipient: req.user._id,
                isRead: false
            },
            { $set: { isRead: true, readAt: new Date() } }
        );

        /* Keep the matching message notification in sync when a thread is opened. */
        const notificationResult = await Notification.updateMany(
            {
                recipient: req.user._id,
                type: "NewMessage",
                isRead: false,
                "data.conversationId": conversation._id
            },
            { $set: { isRead: true, readAt: new Date() } }
        );

        const [unreadCount, notificationUnreadCount] = await Promise.all([
            countUnreadMessages(req.user._id),
            getUnreadNotificationCount(req.user._id)
        ]);

        emitToUser(req.user._id, "message:read", {
            conversationId: conversation._id,
            modifiedCount: result.modifiedCount,
            notificationModifiedCount: notificationResult.modifiedCount,
            unreadCount,
            notificationUnreadCount
        });

        return res.status(200).json({
            success: true,
            message: `${result.modifiedCount} message(s) marked as read.`,
            modifiedCount: result.modifiedCount
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// UNREAD MESSAGE COUNT
// ============================================

const getMessageUnreadCount = async (req, res, next) => {
    try {
        const count = await countUnreadMessages(req.user._id);

        return res.status(200).json({
            success: true,
            count
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getParticipants,
    getConversations,
    createConversation,
    getMessages,
    sendMessage,
    markConversationRead,
    getMessageUnreadCount
};
