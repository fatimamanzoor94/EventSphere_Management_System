
const mongoose = require("mongoose");
const validator = require("validator");

// Legacy documents may contain profile values longer than the current limits.
// Only validate a profile field when the document is new or that field changed.
// Update validators run with a Query context and are only invoked for updated
// paths, so they can safely validate the incoming value.
const shouldValidateProfileField = function (field) {
    if (typeof this.isNew !== "boolean") {
        return true;
    }

    return this.isNew || this.isModified(field);
};

const profileLengthValidator = (field, max, message) => ({
    validator: function (value) {
        if (!shouldValidateProfileField.call(this, field)) {
            return true;
        }

        return typeof value !== "string" || value.length <= max;
    },
    message
});

const userSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required: [true, "Full name is required"],
            trim: true,
            // Legacy profiles keep loading and saving until this field changes.
            validate: {
                validator: function (value) {
                    if (!shouldValidateProfileField.call(this, "fullName")) {
                        return true;
                    }

                    return (
                        typeof value === "string" &&
                        value.length >= 2 &&
                        value.length <= 60
                    );
                },
                message: "Full name must be 2-60 characters."
            }
        },

        email: {
            type: String,
            required: [true, "Email is required"],
            lowercase: true,
            trim: true,
            validate: {
                validator: function (value) {
                    if (!this.isNew) return true;
                    return (
                        typeof value === "string" &&
                        value.length <= 254 &&
                        validator.isEmail(value, {
                            allow_ip_domain: false,
                            allow_utf8_local_part: false,
                            require_tld: true
                        })
                    );
                },
                message: "Please enter a valid email address."
            }
        },

        password: {
            type: String,
            required: [true, "Password is required"],
            select: false,
            validate: {
                validator: function (value) {
                    if (!this.isNew) return true;
                    // Registration hashes with bcrypt before saving; bcrypt
                    // output is always under 72 bytes.
                    return (
                        typeof value === "string" &&
                        value.length >= 8 &&
                        value.length <= 64 &&
                        Buffer.byteLength(value, "utf8") <= 72
                    );
                },
                message: "Password must be 8-64 characters and at most 72 bytes."
            }
        },

        role: {
            type: String,
            enum: ["Admin", "Organizer", "Exhibitor", "Attendee"],
            default: "Attendee",
            required: true
        },

        isActive: {
            type: Boolean,
            default: true
        },

        isEmailVerified: {
            type: Boolean,
            default: false
        },

        passwordResetToken: {
            type: String,
            default: null
        },

        passwordResetExpires: {
            type: Date,
            default: null
        },

        // Fields already present in stored documents are declared so that
        // Mongoose does not silently drop them on save (backward compatible).
        phone: {
            type: String,
            trim: true,
            default: "",
            validate: profileLengthValidator(
                "phone",
                20,
                "Phone number must not exceed 20 characters."
            )
        },
        organization: {
            type: String,
            trim: true,
            default: "",
            validate: profileLengthValidator(
                "organization",
                80,
                "Organization must not exceed 80 characters."
            )
        },
        bio: {
            type: String,
            trim: true,
            default: "",
            validate: profileLengthValidator(
                "bio",
                300,
                "Bio must not exceed 300 characters."
            )
        },
        avatar: {
            type: String,
            trim: true,
            default: "",
            validate: profileLengthValidator(
                "avatar",
                500,
                "Avatar URL must not exceed 500 characters."
            )
        },
        lastLoginAt: {
            type: Date,
            default: null
        },

        // Privacy / consent (official GDPR-style requirement).
        privacyPolicyAccepted: {
            type: Boolean,
            default: false
        },
        termsAccepted: {
            type: Boolean,
            default: false
        },
        marketingConsent: {
            type: Boolean,
            default: false
        },

        // Email verification.
        emailVerificationToken: {
            type: String,
            default: null
        },
        emailVerificationExpires: {
            type: Date,
            default: null
        },

        // Retains a consumed verification hash so repeated clicks on an old
        // link still report success without reactivating the token.
        emailVerificationConsumedToken: {
            type: String,
            default: null
        },

        // Incrementing this version invalidates all previously issued JWTs.
        tokenVersion: {
            type: Number,
            default: 0
        },

        // Account deletion requests are non-destructive until approved.
        deletionRequestedAt: {
            type: Date,
            default: null
        },
        deletionReason: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

// Required so concurrent registrations cannot both pass the pre-check and
// insert the same normalized email.
userSchema.index({ email: 1 }, { unique: true });

const User = mongoose.model("User", userSchema);

module.exports = User;
