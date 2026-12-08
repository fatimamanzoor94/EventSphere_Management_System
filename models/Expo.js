
const mongoose = require("mongoose");

const EXPO_CATEGORIES = ["Technology"];
const EXPO_TITLE_MESSAGE = "Expo title must be 5-100 characters and contain at least 3 letters.";
const EXPO_DESCRIPTION_MESSAGE = "Expo description must be 30-2000 characters and contain at least 20 letters.";
const EXPO_VENUE_MESSAGE = "Venue must be 3-120 characters and contain at least 3 letters.";
const EXPO_CITY_MESSAGE = "City must be 2-50 characters and contain only letters, spaces, hyphens, periods or apostrophes.";
const EXPO_END_MESSAGE = "Expo end date must be after start date.";
const EXPO_DURATION_MESSAGE = "Expo duration cannot exceed 30 days.";
const EXPO_DEADLINE_MESSAGE = "Registration deadline must be in the future and before or equal to the start date.";
const EXPO_BANNER_MESSAGE = "Banner image URL must be a valid http or https image URL of 500 characters or fewer.";

const EXPO_TITLE_VALIDATOR = function (value) {
    const title = String(value ?? "").trim();

    if (
        title.length < 5 ||
        title.length > 100 ||
        !/^[\p{L}\p{N}\s&.,:()#'()+#\-+]*$/u.test(title) ||
        (title.match(/\p{L}/gu) || []).length < 3
    ) {
        return false;
    }

    const letters = Array.from(title.match(/\p{L}/gu) || []).map((letter) => letter.toLowerCase());
    const firstLetter = letters[0];

    return letters.length > 0 && !letters.every((letter) => letter === firstLetter);
};

const EXPO_DESCRIPTION_VALIDATOR = function (value) {
    const description = String(value ?? "").trim();

    if (
        description.length < 30 ||
        description.length > 2000 ||
        (description.match(/\p{L}/gu) || []).length < 20
    ) {
        return false;
    }

    const words = description.split(/\s+/u).filter((word) => /\p{L}/u.test(word));

    if (words.length < 5) {
        return false;
    }

    const normalizedWords = words.map((word) => word.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""));
    const firstWord = normalizedWords[0];

    return normalizedWords.length > 0 && !normalizedWords.every((word) => word === firstWord);
};

const EXPO_VENUE_VALIDATOR = function (value) {
    const venue = String(value ?? "").trim();

    if (
        venue.length < 3 ||
        venue.length > 120 ||
        !/^[\p{L}\p{N}\s,&'().#\-/+]*$/u.test(venue) ||
        (venue.match(/\p{L}/gu) || []).length < 3
    ) {
        return false;
    }

    return true;
};

const EXPO_CITY_VALIDATOR = function (value) {
    const city = String(value ?? "").trim();

    if (
        city.length < 2 ||
        city.length > 50 ||
        !/^[\p{L}\s.\-']+$/u.test(city) ||
        (city.match(/\p{L}/gu) || []).length < 2
    ) {
        return false;
    }

    return true;
};

const EXPO_END_DATE_VALIDATOR = function () {
    const startDate = this.startDate;
    const endDate = this.endDate;

    if (!startDate || !endDate) {
        return true;
    }

    if (new Date(endDate).getTime() <= new Date(startDate).getTime()) {
        return false;
    }

    return new Date(endDate).getTime() - new Date(startDate).getTime() <=
        30 * 24 * 60 * 60 * 1000;
};

const EXPO_DEADLINE_VALIDATOR = function () {
    const startDate = this.startDate;
    const registrationDeadline = this.registrationDeadline;

    if (!startDate || !registrationDeadline) {
        return true;
    }

    return new Date(registrationDeadline).getTime() <= new Date(startDate).getTime();
};

const EXPO_BANNER_VALIDATOR = function (value) {
    const banner = String(value ?? "").trim();

    if (!banner) {
        return true;
    }

    if (banner.length > 500) {
        return false;
    }

    try {
        const parsed = new URL(banner);
        if (
            !["http:", "https:"].includes(parsed.protocol) ||
            !parsed.hostname
        ) {
            return false;
        }
    } catch {
        return false;
    }

    return true;
};

// =====================================
// EXPO SCHEMA
// =====================================

const expoSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, EXPO_TITLE_MESSAGE],
            trim: true,
            minlength: [5, EXPO_TITLE_MESSAGE],
            maxlength: [100, EXPO_TITLE_MESSAGE],
            validate: {
                validator: EXPO_TITLE_VALIDATOR,
                message: EXPO_TITLE_MESSAGE
            }
        },

        description: {
            type: String,
            required: [true, EXPO_DESCRIPTION_MESSAGE],
            trim: true,
            minlength: [30, EXPO_DESCRIPTION_MESSAGE],
            maxlength: [2000, EXPO_DESCRIPTION_MESSAGE],
            validate: {
                validator: EXPO_DESCRIPTION_VALIDATOR,
                message: EXPO_DESCRIPTION_MESSAGE
            }
        },

        category: {
            type: String,
            required: [true, "Expo category is required"],
            trim: true,
            enum: EXPO_CATEGORIES
        },

        venue: {
            type: String,
            required: [true, EXPO_VENUE_MESSAGE],
            trim: true,
            minlength: [3, EXPO_VENUE_MESSAGE],
            maxlength: [120, EXPO_VENUE_MESSAGE],
            validate: {
                validator: EXPO_VENUE_VALIDATOR,
                message: EXPO_VENUE_MESSAGE
            }
        },

        city: {
            type: String,
            required: [true, EXPO_CITY_MESSAGE],
            trim: true,
            minlength: [2, EXPO_CITY_MESSAGE],
            maxlength: [50, EXPO_CITY_MESSAGE],
            validate: {
                validator: EXPO_CITY_VALIDATOR,
                message: EXPO_CITY_MESSAGE
            }
        },

        startDate: {
            type: Date,
            required: [true, "Expo start date is required"]
        },

        endDate: {
            type: Date,
            required: [true, "Expo end date is required"],
            validate: {
                validator: EXPO_END_DATE_VALIDATOR,
                message: EXPO_END_MESSAGE
            }
        },

        registrationDeadline: {
            type: Date,
            required: [true, EXPO_DEADLINE_MESSAGE],
            validate: {
                validator: EXPO_DEADLINE_VALIDATOR,
                message: EXPO_DEADLINE_MESSAGE
            }
        },

        bannerImage: {
            type: String,
            default: null,
            maxlength: [500, EXPO_BANNER_MESSAGE],
            validate: {
                validator: EXPO_BANNER_VALIDATOR,
                message: EXPO_BANNER_MESSAGE
            }
        },

        organizer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        status: {
            type: String,
            enum: ["Draft", "Published", "Cancelled", "Completed"],
            default: "Draft"
        },

        isPublished: {
            type: Boolean,
            default: false
        },

        // Additive fields used for public discovery and richer expo details.
        theme: {
            type: String,
            trim: true,
            maxlength: 150,
            default: ""
        },
        featured: {
            type: Boolean,
            default: false
        },
        tags: {
            type: [String],
            default: []
        },
        capacity: {
            type: Number,
            default: null,
            min: 1
        }
    },
    {
        timestamps: true
    }
);

// =====================================
// EXPORT EXPO MODEL
// =====================================

const Expo = mongoose.model("Expo", expoSchema);

module.exports = Expo;
