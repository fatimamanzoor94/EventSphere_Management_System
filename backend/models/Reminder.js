const mongoose = require("mongoose");

const reminderSchema = new mongoose.Schema(
    {
        attendee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        session: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Session",
            required: true
        },
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true
        },
        scheduledFor: {
            type: Date,
            required: true
        },
        sentAt: {
            type: Date,
            default: null
        },
        emailSent: {
            type: Boolean,
            default: false
        },
        status: {
            type: String,
            enum: ["Pending", "Sent", "Failed"],
            default: "Pending"
        }
    },
    { timestamps: true }
);

// One reminder per attendee per session prevents duplicates.
reminderSchema.index({ session: 1, attendee: 1 }, { unique: true });
reminderSchema.index({ status: 1, scheduledFor: 1 });

module.exports = mongoose.model("Reminder", reminderSchema);
