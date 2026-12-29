
const mongoose = require("mongoose");

// =====================================
// SPEAKER SCHEMA
// =====================================

const speakerSchema = new mongoose.Schema(
    {
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true
        },

        fullName: {
            type: String,
            required: [true, "Speaker name is required."],
            trim: true,
            minlength: 3,
            maxlength: 100
        },

        designation: {
            type: String,
            required: [true, "Speaker designation is required."],
            trim: true,
            maxlength: 100
        },

        organization: {
            type: String,
            trim: true,
            maxlength: 150,
            default: ""
        },

        email: {
            type: String,
            trim: true,
            lowercase: true,
            required: [true, "Speaker email is required."]
        },

        bio: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        profileImage: {
            type: String,
            default: null
        },

        expertise: {
            type: [String],
            default: []
        },

        status: {
            type: String,
            enum: ["Active", "Inactive"],
            default: "Active"
        }
    },
    {
        timestamps: true
    }
);

// =====================================
// EXPORT SPEAKER MODEL
// =====================================

module.exports = mongoose.model("Speaker", speakerSchema);
