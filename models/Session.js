
const mongoose = require("mongoose");

// =====================================
// SESSION SCHEMA
// =====================================

const sessionSchema = new mongoose.Schema(
    {
        // Expo to which this session belongs
        expo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expo",
            required: true
        },

        // Session information
        title: {
            type: String,
            required: [true, "Session title is required."],
            trim: true,
            minlength: 3,
            maxlength: 150
        },

        description: {
            type: String,
            required: [true, "Session description is required."],
            trim: true,
            maxlength: 2000
        },

        topic: {
            type: String,
            required: [true, "Session topic is required."],
            trim: true,
            maxlength: 150
        },

        // Assigned speaker
        speaker: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Speaker",
            required: true
        },

        // Session venue or room
        location: {
            type: String,
            required: [true, "Session location is required."],
            trim: true,
            maxlength: 150
        },

        // Session timing
        startTime: {
            type: Date,
            required: [true, "Session start time is required."]
        },

        endTime: {
            type: Date,
            required: [true, "Session end time is required."],
            validate: {
                validator: function (value) {
                    return !this.startTime || value > this.startTime;
                },
                message: "Session end time must be after start time."
            }
        },

        // Maximum attendees allowed
        capacity: {
            type: Number,
            required: [true, "Session capacity is required."],
            min: 1
        },

        status: {
            type: String,
            enum: ["Scheduled", "Ongoing", "Completed", "Cancelled"],
            default: "Scheduled"
        }
    },
    {
        timestamps: true
    }
);

// =====================================
// EXPORT SESSION MODEL
// =====================================

module.exports = mongoose.model("Session", sessionSchema);
