
const mongoose = require("mongoose");

const boothSchema = new mongoose.Schema(
    {
        // Expo reference
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true
        },

        // Hall reference
        hall: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Hall",
            required: true
        },

        // Booth information
        boothNumber: {
            type: String,
            required: [true, "Booth number is required."],
            trim: true,
            uppercase: true
        },

        boothName: {
            type: String,
            trim: true,
            maxlength: 60,
            default: ""
        },

        description: {
            type: String,
            trim: true,
            maxlength: 300,
            default: ""
        },

        // Booth dimensions
        size: {
            width: {
                type: Number,
                required: true,
                min: 1,
                max: 100
            },
            length: {
                type: Number,
                required: true,
                min: 1,
                max: 100
            }
        },

        area: {
            type: Number,
            required: true,
            min: 1
        },

        // Booth pricing
        price: {
            type: Number,
            required: true,
            min: 0,
            max: 100000000
        },

        // Booth location
        location: {
            row: {
                type: String,
                trim: true,
                default: ""
            },
            column: {
                type: String,
                trim: true,
                default: ""
            }
        },

        // Booth facilities
        facilities: [{
            type: String,
            trim: true,
            maxlength: 30
        }],

        // Booth availability. Booked/Blocked are organizer-facing values;
        // Reserved/Assigned/Occupied/Unavailable are preserved for old data.
        status: {
            type: String,
            enum: [
                "Available",
                "Reserved",
                "Booked",
                "Assigned",
                "Occupied",
                "Blocked",
                "Unavailable"
            ],
            default: "Available"
        },

        // Assigned exhibitor
        assignedExhibitor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        // Visual coordinates for the interactive floor plan. Existing records
        // default to (0,0) and can be positioned later without data loss.
        position: {
            x: { type: Number, default: 0 },
            y: { type: Number, default: 0 }
        },
        layout: {
            width: { type: Number, default: null },
            height: { type: Number, default: null },
            rotation: { type: Number, default: 0 },
            shape: {
                type: String,
                enum: ["rect", "circle", "polygon"],
                default: "rect"
            }
        }
    },
    {
        timestamps: true
    }
);

// Booth number must be unique within the same hall
boothSchema.index(
    { hall: 1, boothNumber: 1 },
    { unique: true }
);

// Query indexes for filtered, paginated organizer lists.
boothSchema.index({ expo: 1, status: 1 });
boothSchema.index({ expo: 1, hall: 1 });
boothSchema.index({ expo: 1, boothNumber: 1 });
boothSchema.index({ hall: 1, "location.row": 1, "location.column": 1 });

module.exports = mongoose.model("Booth", boothSchema);
