const mongoose = require("mongoose");

// =====================================
// SESSION BOOKMARK SCHEMA
// =====================================

const sessionBookmarkSchema = new mongoose.Schema(
    {
        session: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Session",
            required: true
        },

        attendee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        bookmarkedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate bookmarks
sessionBookmarkSchema.index(
    { session: 1, attendee: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "SessionBookmark",
    sessionBookmarkSchema
);