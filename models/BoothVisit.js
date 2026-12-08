const mongoose = require("mongoose");

// Privacy-preserving booth view record. No user id, IP or user agent is stored:
// `viewerHash` is a one-way digest used only for the 30-minute de-duplication window.
const boothVisitSchema = new mongoose.Schema(
    {
        booth: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booth",
            required: true
        },
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true
        },
        viewerHash: {
            type: String,
            required: true,
            trim: true
        },
        viewedAt: {
            type: Date,
            default: Date.now
        }
    },
    { timestamps: true }
);

boothVisitSchema.index({ booth: 1, viewerHash: 1, viewedAt: -1 });
boothVisitSchema.index({ expo: 1, viewedAt: -1 });

module.exports = mongoose.model("BoothVisit", boothVisitSchema);
