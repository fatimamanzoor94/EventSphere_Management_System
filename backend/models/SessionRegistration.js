
const mongoose = require("mongoose");

// =====================================
// SESSION REGISTRATION SCHEMA
// =====================================

const sessionRegistrationSchema = new mongoose.Schema(
    {
        session: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Session",
            required: [true, "Session is required"]
        },

        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: [true, "Expo is required"]
        },

        attendee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Attendee is required"]
        },

        status: {
            type: String,
            enum: ["Registered", "Cancelled", "Attended"],
            default: "Registered"
        },

        registeredAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate registrations for the same session
sessionRegistrationSchema.index(
    { session: 1, attendee: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "SessionRegistration",
    sessionRegistrationSchema
);
