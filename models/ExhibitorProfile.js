
const mongoose = require("mongoose");

const exhibitorProfileSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },

        companyName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 150
        },

        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 2000
        },

        industry: {
            type: String,
            required: true,
            trim: true
        },

        website: {
            type: String,
            trim: true,
            default: ""
        },

        contactNumber: {
            type: String,
            required: true,
            trim: true
        },

        address: {
            type: String,
            required: true,
            trim: true
        },

        productsServices: [{
            type: String,
            trim: true
        }],

        logo: {
            type: String,
            default: ""
        },

        // Additive fields for search, booth staff and required documents.
        keywords: {
            type: [String],
            default: []
        },
        boothStaff: [
            {
                name: { type: String, trim: true, default: "" },
                role: { type: String, trim: true, default: "" },
                email: { type: String, trim: true, default: "" },
                phone: { type: String, trim: true, default: "" }
            }
        ],
        documents: {
            type: [String],
            default: []
        }
    },
    {
        timestamps: true
    }
);

exhibitorProfileSchema.index({
    companyName: "text",
    industry: "text",
    description: "text",
    productsServices: "text",
    keywords: "text"
});

module.exports = mongoose.model(
    "ExhibitorProfile",
    exhibitorProfileSchema
);
