
const mongoose = require("mongoose");

const floorPlanSchema = new mongoose.Schema(
    {
        // Expo reference
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true,
            unique: true
        },

        // Floor plan information
        title: {
            type: String,
            required: [true, "Floor plan title is required."],
            trim: true,
            maxlength: 150
        },

        description: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        // Floor plan layout image
        layoutImage: {
            type: String,
            trim: true,
            default: ""
        },

        // Floor plan dimensions
        dimensions: {
            width: {
                type: Number,
                min: 1,
                default: null
            },
            height: {
                type: Number,
                min: 1,
                default: null
            }
        },

        // Floor plan status
        status: {
            type: String,
            enum: ["Draft", "Published"],
            default: "Draft"
        },

        // Published date
        publishedAt: {
            type: Date,
            default: null
        },

        // Existing documents contain these fields; declare them so saves
        // preserve them. Zones hold named areas used by the interactive plan.
        zones: {
            type: [mongoose.Schema.Types.Mixed],
            default: []
        },
        canvasSettings: {
            backgroundColor: {
                type: String,
                default: "#ffffff"
            },
            gridSize: {
                type: Number,
                default: 20
            },
            showGrid: {
                type: Boolean,
                default: true
            }
        },
        // Kept as Mixed so the full { x, y, width, height } object sent by the
        // floor-plan editor is preserved. null means "no entrance marker".
        entrance: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("FloorPlan", floorPlanSchema);
