
const mongoose = require("mongoose");

const expoApplicationSchema = new mongoose.Schema(
    {
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true
        },

        exhibitor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        company: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ExhibitorProfile",
            required: true
        },

        boothRequirements: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        message: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        status: {
            type: String,
            enum: ["Pending", "Approved", "Rejected"],
            default: "Pending"
        },

        organizerResponse: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        reviewedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// One application per exhibitor for each expo
expoApplicationSchema.index(
    { expo: 1, exhibitor: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "ExpoApplication",
    expoApplicationSchema
);
