const mongoose = require("mongoose");

const supportResponseSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 2000
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    },
    { _id: true }
);

const supportTicketSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        subject: {
            type: String,
            required: true,
            trim: true,
            minlength: 5,
            maxlength: 100
        },
        description: {
            type: String,
            required: true,
            trim: true,
            minlength: 20,
            maxlength: 1000
        },
        category: {
            type: String,
            enum: ["Account", "Expo", "Booth", "Session", "Payment", "Other"],
            default: "Other"
        },
        priority: {
            type: String,
            enum: ["Low", "Medium", "High"],
            default: "Medium"
        },
        status: {
            type: String,
            enum: ["Open", "In Progress", "Resolved", "Closed"],
            default: "Open"
        },
        responses: {
            type: [supportResponseSchema],
            default: []
        },
        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        resolvedAt: {
            type: Date,
            default: null
        },
        ticketNumber: {
            type: String,
            default: null
        }
    },
    { timestamps: true }
);

supportTicketSchema.index({ user: 1, createdAt: -1 });
supportTicketSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("SupportTicket", supportTicketSchema);
