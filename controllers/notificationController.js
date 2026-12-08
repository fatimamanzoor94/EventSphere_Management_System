const mongoose = require("mongoose");

const Notification = require("../models/Notification");
const { emitToUser } = require("../utils/socket");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

// ============================================
// LIST NOTIFICATIONS
// ============================================

const getMyNotifications = async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
        const skip = (page - 1) * limit;

        const filter = { recipient: req.user._id };

        if (req.query.isRead === "true") {
            filter.isRead = true;
        } else if (req.query.isRead === "false") {
            filter.isRead = false;
        }

        if (req.query.type) {
            filter.type = String(req.query.type).slice(0, 80);
        }

        const [notifications, total, unread] = await Promise.all([
            Notification.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Notification.countDocuments(filter),
            Notification.countDocuments({
                recipient: req.user._id,
                isRead: false
            })
        ]);

        return res.status(200).json({
            success: true,
            total,
            unreadCount: unread,
            pagination: {
                currentPage: page,
                limit,
                totalPages: Math.ceil(total / limit),
                hasNextPage: page * limit < total,
                hasPreviousPage: page > 1
            },
            notifications
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// UNREAD COUNT
// ============================================

const getUnreadCount = async (req, res, next) => {
    try {
        const count = await Notification.countDocuments({
            recipient: req.user._id,
            isRead: false
        });

        return res.status(200).json({
            success: true,
            count
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// MARK ONE AS READ
// ============================================

const markAsRead = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, recipient: req.user._id },
            { $set: { isRead: true, readAt: new Date() } },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        const unreadCount = await Notification.countDocuments({
            recipient: req.user._id,
            isRead: false
        });

        emitToUser(req.user._id, "notification:read", {
            id: notification._id,
            unreadCount
        });

        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
            notification
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// MARK ALL AS READ
// ============================================

const markAllAsRead = async (req, res, next) => {
    try {
        const result = await Notification.updateMany(
            { recipient: req.user._id, isRead: false },
            { $set: { isRead: true, readAt: new Date() } }
        );

        emitToUser(req.user._id, "notifications:read-all", {
            unreadCount: 0,
            modifiedCount: result.modifiedCount
        });

        return res.status(200).json({
            success: true,
            message: `${result.modifiedCount} notification(s) marked as read.`,
            modifiedCount: result.modifiedCount
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// DELETE NOTIFICATION
// ============================================

const deleteNotification = async (req, res, next) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notification = await Notification.findOneAndDelete({
            _id: req.params.id,
            recipient: req.user._id
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        const unreadCount = await Notification.countDocuments({
            recipient: req.user._id,
            isRead: false
        });

        emitToUser(req.user._id, "notification:deleted", {
            id: notification._id,
            unreadCount
        });

        return res.status(200).json({
            success: true,
            message: "Notification deleted."
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getMyNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification
};
