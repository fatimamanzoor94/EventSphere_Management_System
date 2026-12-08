const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
    {
        participants: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true
            }
        ],
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            default: null
        },
        subject: {
            type: String,
            trim: true,
            maxlength: 150,
            default: ""
        },
        lastMessageAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

module.exports = mongoose.model("Conversation", conversationSchema);
