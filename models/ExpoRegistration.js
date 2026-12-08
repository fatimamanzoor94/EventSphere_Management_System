
const mongoose = require("mongoose");

// =====================================
// EXPO REGISTRATION SCHEMA
// =====================================

const expoRegistrationSchema = new mongoose.Schema(
    {
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true
        },

        attendee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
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

// Prevent duplicate registrations for the same Expo
expoRegistrationSchema.index(
    { expo: 1, attendee: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "ExpoRegistration",
    expoRegistrationSchema
);
