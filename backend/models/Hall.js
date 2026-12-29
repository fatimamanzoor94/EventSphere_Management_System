
const mongoose = require("mongoose");

const hallSchema = new mongoose.Schema(
    {
        // Expo to which this hall belongs
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true
        },

        // Hall information
        hallName: {
            type: String,
            required: [true, "Hall name is required."],
            trim: true,
            maxlength: 60
        },

        hallCode: {
            type: String,
            required: [true, "Hall code is required."],
            trim: true,
            uppercase: true,
            maxlength: 12
        },

        description: {
            type: String,
            trim: true,
            maxlength: 300,
            default: ""
        },

        // Hall dimensions and capacity
        totalArea: {
            type: Number,
            required: [true, "Hall area is required."],
            min: 0,
            max: 1000000
        },

        maxBoothCapacity: {
            type: Number,
            required: [true, "Maximum booth capacity is required."],
            min: 1,
            max: 1000
        },

        status: {
            type: String,
            enum: ["Active", "Inactive"],
            default: "Active"
        },

        // Position and size on a multi-hall floor plan.
        layout: {
            x: { type: Number, default: null },
            y: { type: Number, default: null },
            width: { type: Number, default: null },
            height: { type: Number, default: null }
        }
    },
    {
        timestamps: true
    }
);

// Hall code must be unique within the same Expo
hallSchema.index(
    { expo: 1, hallCode: 1 },
    { unique: true }
);

// Query indexes for the organizer venue workspace.
hallSchema.index({ expo: 1, status: 1 });
hallSchema.index({ expo: 1, hallName: 1 });

module.exports = mongoose.model("Hall", hallSchema);
