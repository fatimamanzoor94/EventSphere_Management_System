const Notification = require("../models/Notification");
const { emitToUser } = require("./socket");

/**
 * Create a user notification and deliver it in real time when the user has
 * an authenticated Socket.IO connection. Database storage is the source of
 * truth; Socket.IO is only a delivery channel.
 */
const getUnreadNotificationCount = (recipient) =>
    Notification.countDocuments({ recipient, isRead: false });

const createNotification = async ({
    recipient,
    type = "System",
    title,
    message,
    data = {},
    link
}) => {
    if (!recipient || !title || !message) {
        return null;
    }

    const notificationData =
        data && typeof data === "object" && !Array.isArray(data) ? { ...data } : {};

    /* Optional deep link. Existing callers and stored notifications are unchanged. */
    if (link && !notificationData.link) {
        notificationData.link = link;
    }

    const notification = await Notification.create({
        recipient,
        type,
        title,
        message,
        data: notificationData
    });

    const unreadCount = await getUnreadNotificationCount(recipient);

    emitToUser(recipient, "notification:new", {
        id: notification._id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        data: notification.data,
        isRead: false,
        createdAt: notification.createdAt,
        unreadCount
    });

    return notification;
};

module.exports = { createNotification, getUnreadNotificationCount };
