const mongoose = require("mongoose");

const activityLogSchema = new mongoose.Schema(
    {
        actor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        action: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },
        entityType: {
            type: String,
            trim: true,
            maxlength: 50,
            default: ""
        },
        entityId: {
            type: String,
            trim: true,
            default: ""
        },
        description: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },
        ip: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ actor: 1, createdAt: -1 });
activityLogSchema.index({ action: 1, createdAt: -1 });
activityLogSchema.index({ entityType: 1, createdAt: -1 });
activityLogSchema.index({ entityId: 1, createdAt: -1 });

module.exports = mongoose.model("ActivityLog", activityLogSchema);
