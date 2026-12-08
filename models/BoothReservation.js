
const mongoose = require("mongoose");

const boothReservationSchema = new mongoose.Schema(
    {
        // Expo reference
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true
        },

        // Booth reference
        booth: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booth",
            required: true
        },

        // Exhibitor who requested the booth
        exhibitor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        // Reservation request message
        message: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        // Reservation status
        status: {
            type: String,
            enum: ["Pending", "Approved", "Rejected", "Cancelled"],
            default: "Pending"
        },

        // Organizer who reviews the request
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        // Review date
        reviewedAt: {
            type: Date,
            default: null
        },

        // Rejection reason
        rejectionReason: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model(
    "BoothReservation",
    boothReservationSchema
);
