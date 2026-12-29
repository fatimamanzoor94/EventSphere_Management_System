const mongoose = require("mongoose");

const consentRecordSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        type: {
            type: String,
            enum: ["PrivacyPolicy", "Terms", "Marketing"],
            required: true
        },
        accepted: {
            type: Boolean,
            required: true
        },
        version: {
            type: String,
            default: "1.0"
        },
        ip: {
            type: String,
            default: ""
        },
        userAgent: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

consentRecordSchema.index({ user: 1, type: 1 });

module.exports = mongoose.model("ConsentRecord", consentRecordSchema);
