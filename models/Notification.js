const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        type: {
            type: String,
            enum: [
                "ApplicationApproved",
                "ApplicationRejected",
                "ReservationApproved",
                "ReservationRejected",
                "ExpoRegistration",
                "SessionRegistration",
                "ScheduleChange",
                "NewMessage",
                "SessionReminder",
                "System"
            ],
            default: "System"
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 150
        },
        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000
        },
        data: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },
        isRead: {
            type: Boolean,
            default: false
        },
        readAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
