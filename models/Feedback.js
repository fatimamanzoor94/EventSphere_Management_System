const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            default: null
        },
        role: {
            type: String,
            enum: ["Admin", "Organizer", "Exhibitor", "Attendee", "Guest"],
            default: "Guest"
        },
        name: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },
        email: {
            type: String,
            trim: true,
            lowercase: true,
            maxlength: 254,
            default: ""
        },
        isAnonymous: {
            type: Boolean,
            default: false
        },
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5
        },
        comment: {
            type: String,
            required: true,
            trim: true,
            maxlength: 2000
        },
        status: {
            type: String,
            enum: ["New", "Reviewed", "Archived"],
            default: "New"
        },
        response: {
            type: String,
            trim: true,
            maxlength: 2000,
            default: ""
        },
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    { timestamps: true }
);

feedbackSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Feedback", feedbackSchema);
