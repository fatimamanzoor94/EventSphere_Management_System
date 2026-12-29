
const Expo = require("../models/Expo");
const mongoose = require("mongoose");

// =====================================
// HELPER FUNCTIONS
// =====================================

// Escape special characters in search text
const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Validate date values
const isValidDate = (value) => {
    const parsedDate = new Date(value);
    return !Number.isNaN(parsedDate.getTime());
};

// Validate MongoDB ObjectId
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

// Validate MongoDB ObjectId
const EXPO_CATEGORIES = Expo.schema.path("category")?.enumValues || ["Technology"];
const EXPO_STATUSES = Expo.schema.path("status")?.enumValues || [
    "Draft",
    "Published",
    "Cancelled",
    "Completed"
];

const findInvalidEnumField = (expo) => {
    if (!expo) return null;
    for (const [field, allowed] of Object.entries({
        category: EXPO_CATEGORIES,
        status: EXPO_STATUSES
    })) {
        if (expo[field] != null && !allowed.includes(expo[field])) {
            return field;
        }
    }
    return null;
};

const invalidEnumResponse = (res, field) =>
    res.status(400).json({
        success: false,
        message: `This expo has an invalid ${field}. Edit the expo and choose a valid one.`
    });
const EXPO_TITLE_MESSAGE = "Expo title must be 5-100 characters and contain at least 3 letters.";
const EXPO_DESCRIPTION_MESSAGE = "Expo description must be 30-2000 characters and contain at least 20 letters.";
const EXPO_CATEGORY_MESSAGE = "Please choose a valid Expo category.";
const EXPO_CITY_MESSAGE = "City must be 2-50 characters and contain only letters, spaces, hyphens, periods or apostrophes.";
const EXPO_VENUE_MESSAGE = "Venue must be 3-120 characters and contain at least 3 letters.";
const EXPO_START_MESSAGE = "Start date must be in the future.";
const EXPO_END_MESSAGE = "Expo end date must be after start date.";
const EXPO_DURATION_MESSAGE = "Expo duration cannot exceed 30 days.";
const EXPO_DEADLINE_MESSAGE = "Registration deadline must be in the future and before or equal to the start date.";
const EXPO_BANNER_MESSAGE = "Banner image URL must be a valid http or https image URL of 500 characters or fewer.";

const normalizeExpoText = (value) =>
    typeof value === "string"
        ? value.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()
        : String(value ?? "").trim();

const expoLetterCount = (value) => (String(value || "").match(/\p{L}/gu) || []).length;

const isMeaningfulExpoTitle = (value) => {
    const title = normalizeExpoText(value);

    if (
        title.length < 5 ||
        title.length > 100 ||
        !/^[\p{L}\p{N}\s&.,:()#'()+#\-+]*$/u.test(title) ||
        expoLetterCount(title) < 3
    ) {
        return false;
    }

    const letters = Array.from(title.match(/\p{L}/gu) || []).map((letter) => letter.toLowerCase());
    const firstLetter = letters[0];

    return letters.length > 0 && !letters.every((letter) => letter === firstLetter);
};

const isMeaningfulExpoDescription = (value) => {
    const description = normalizeExpoText(value);

    if (
        description.length < 30 ||
        description.length > 2000 ||
        expoLetterCount(description) < 20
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

const isValidExpoCity = (value) => {
    const city = normalizeExpoText(value);

    if (
        city.length < 2 ||
        city.length > 50 ||
        !/^[\p{L}\s.\-']+$/u.test(city) ||
        expoLetterCount(city) < 2
    ) {
        return false;
    }

    return true;
};

const isValidExpoVenue = (value) => {
    const venue = normalizeExpoText(value);

    if (
        venue.length < 3 ||
        venue.length > 120 ||
        !/^[\p{L}\p{N}\s,&'().#\-/+]*$/u.test(venue) ||
        expoLetterCount(venue) < 3
    ) {
        return false;
    }

    return true;
};

const isValidExpoBannerUrl = (value) => {
    const banner = typeof value === "string" ? value.trim() : String(value ?? "").trim();

    if (!banner || banner.length > 500 || /\s/u.test(banner)) {
        return false;
    }

    try {
        const parsed = new URL(banner);
        return ["http:", "https:"].includes(parsed.protocol) && Boolean(parsed.hostname);
    } catch {
        return false;
    }
};

const isValidExpoDateValue = (value) => {
    const date = new Date(value);
    return !Number.isNaN(date.getTime());
};

const isExpoStartInFuture = (value) => {
    const date = new Date(value);
    return date.getTime() > Date.now() + 5 * 60 * 1000;
};

const isExpoEndAfterStart = (endDate, startDate) => {
    return new Date(endDate).getTime() > new Date(startDate).getTime();
};

const isExpoDurationWithinLimit = (startDate, endDate) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    return end.getTime() - start.getTime() <= 30 * 24 * 60 * 60 * 1000;
};

const isExpoDeadlineBeforeStart = (deadline, startDate) => {
    return new Date(deadline).getTime() <= new Date(startDate).getTime();
};


// =====================================
// CREATE EXPO
// =====================================

const validateExpoPayload = (payload, { existingExpo = null } = {}) => {
    const errors = {};

    const title = normalizeExpoText(payload.title);
    if (!isMeaningfulExpoTitle(title)) {
        errors.title = EXPO_TITLE_MESSAGE;
    }

    const description = normalizeExpoText(payload.description);
    if (!isMeaningfulExpoDescription(description)) {
        errors.description = EXPO_DESCRIPTION_MESSAGE;
    }

    const category = normalizeExpoText(payload.category);
    if (!EXPO_CATEGORIES.includes(category)) {
        errors.category = EXPO_CATEGORY_MESSAGE;
    }

    const city = normalizeExpoText(payload.city);
    if (!isValidExpoCity(city)) {
        errors.city = EXPO_CITY_MESSAGE;
    }

    const venue = normalizeExpoText(payload.venue);
    if (!isValidExpoVenue(venue)) {
        errors.venue = EXPO_VENUE_MESSAGE;
    }

    const startDate = isValidExpoDateValue(payload.startDate) ? new Date(payload.startDate) : null;
    const endDate = isValidExpoDateValue(payload.endDate) ? new Date(payload.endDate) : null;
    const registrationDeadline = isValidExpoDateValue(payload.registrationDeadline)
        ? new Date(payload.registrationDeadline)
        : null;

    const existingStartDate = existingExpo ? new Date(existingExpo.startDate) : null;
    const startUnchanged =
        Boolean(existingStartDate && payload.startDate) &&
        new Date(payload.startDate).getTime() === existingStartDate.getTime();
    const startAlreadyStarted =
        Boolean(existingStartDate) && existingStartDate.getTime() <= Date.now();
    const effectiveStartDate =
        startUnchanged && startAlreadyStarted ? existingStartDate : startDate;

    if (!startDate) {
        errors.startDate = "Start date must be a valid date.";
    } else if (!startUnchanged || !startAlreadyStarted) {
        if (!isExpoStartInFuture(startDate)) {
            errors.startDate = EXPO_START_MESSAGE;
        }
    }

    if (!endDate) {
        errors.endDate = "End date must be a valid date.";
    } else if (!effectiveStartDate) {
        errors.endDate = EXPO_END_MESSAGE;
    } else if (!isExpoEndAfterStart(endDate, effectiveStartDate)) {
        errors.endDate = EXPO_END_MESSAGE;
    } else if (!isExpoDurationWithinLimit(effectiveStartDate, endDate)) {
        errors.endDate = EXPO_DURATION_MESSAGE;
    }

    if (!registrationDeadline) {
        errors.registrationDeadline = "Registration deadline must be a valid date.";
    } else if (!effectiveStartDate) {
        errors.registrationDeadline = "Registration deadline must be before or equal to the start date.";
    } else if (!isExpoDeadlineBeforeStart(registrationDeadline, effectiveStartDate)) {
        errors.registrationDeadline = EXPO_DEADLINE_MESSAGE;
    } else if (!startUnchanged || !startAlreadyStarted) {
        if (!isExpoStartInFuture(registrationDeadline)) {
            errors.registrationDeadline = EXPO_DEADLINE_MESSAGE;
        }
    }

    const bannerImage = payload.bannerImage;
    if (
        bannerImage !== undefined &&
        bannerImage !== null &&
        String(bannerImage).trim() !== "" &&
        !isValidExpoBannerUrl(bannerImage)
    ) {
        errors.bannerImage = EXPO_BANNER_MESSAGE;
    }

    return errors;
};

const createExpo = async (req, res) => {
    try {
        const {
            title,
            description,
            category,
            venue,
            city,
            startDate,
            endDate,
            registrationDeadline,
            bannerImage
        } = req.body;

        const errors = validateExpoPayload(req.body);
        if (Object.keys(errors).length > 0) {
            return res.status(400).json({
                success: false,
                message: "Please correct the highlighted fields.",
                data: null,
                errors
            });
        }

        const expoStartDate = new Date(startDate);
        const expoEndDate = new Date(endDate);
        const deadline = new Date(registrationDeadline);

        const existingExpo = await Expo.findOne({
            organizer: req.user._id,
            title: new RegExp(`^${escapeRegex(normalizeExpoText(title))}$`, "i"),
            startDate: expoStartDate
        });

        if (existingExpo) {
            return res.status(409).json({
                success: false,
                message: "You already have an expo with this title and start date.",
                data: null,
                errors: {
                    title: "You already have an expo with this title and start date."
                }
            });
        }

        const expo = await Expo.create({
            title: normalizeExpoText(title),
            description: normalizeExpoText(description),
            category: normalizeExpoText(category),
            venue: normalizeExpoText(venue),
            city: normalizeExpoText(city),
            startDate: expoStartDate,
            endDate: expoEndDate,
            registrationDeadline: deadline,
            bannerImage: bannerImage ? normalizeExpoText(bannerImage) : null,
            organizer: req.user._id,
            status: "Draft",
            isPublished: false
        });

        return res.status(201).json({
            success: true,
            message: "Expo created successfully!",
            expo
        });

    } catch (error) {
        console.error("Create Expo Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Server error while creating Expo."
        });
    }
};


// =====================================
// GET MY EXPOS (ORGANIZER)
// =====================================

const getMyExpos = async (req, res) => {
    try {
        const expos = await Expo.find({
            organizer: req.user._id
        }).sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            message: "Your Expos fetched successfully!",
            totalExpos: expos.length,
            expos
        });

    } catch (error) {
        console.error("Get My Expos Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching Expos."
        });
    }
};


// =====================================
// GET SINGLE EXPO (ORGANIZER)
// =====================================

const getExpoById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const expo = await Expo.findOne({
            _id: id,
            organizer: req.user._id
        });

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found or you do not have permission to access it."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Expo details fetched successfully!",
            expo
        });

    } catch (error) {
        console.error("Get Single Expo Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching Expo details."
        });
    }
};


// =====================================
// UPDATE EXPO (ORGANIZER)
// =====================================

const updateExpo = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            title,
            description,
            category,
            venue,
            city,
            startDate,
            endDate,
            registrationDeadline,
            bannerImage
        } = req.body;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const expo = await Expo.findOne({
            _id: id,
            organizer: req.user._id
        });

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found or you do not have permission to update it."
            });
        }

        const errors = validateExpoPayload(req.body, { existingExpo: expo });
        if (Object.keys(errors).length > 0) {
            return res.status(400).json({
                success: false,
                message: "Please correct the highlighted fields.",
                data: null,
                errors
            });
        }

        const existingExpoForUpdate = await Expo.findOne({
            organizer: req.user._id,
            _id: { $ne: expo._id },
            title: new RegExp(`^${escapeRegex(normalizeExpoText(title))}$`, "i"),
            startDate: new Date(startDate)
        });

        if (existingExpoForUpdate) {
            return res.status(409).json({
                success: false,
                message: "You already have an expo with this title and start date.",
                data: null,
                errors: {
                    title: "You already have an expo with this title and start date."
                }
            });
        }

        expo.title = normalizeExpoText(title);
        expo.description = normalizeExpoText(description);
        expo.category = normalizeExpoText(category);
        expo.venue = normalizeExpoText(venue);
        expo.city = normalizeExpoText(city);
        expo.startDate = new Date(startDate);
        expo.endDate = new Date(endDate);
        expo.registrationDeadline = new Date(registrationDeadline);
        expo.bannerImage = bannerImage ? normalizeExpoText(bannerImage) : null;

        const updatedExpo = await expo.save();

        return res.status(200).json({
            success: true,
            message: "Expo updated successfully!",
            expo: updatedExpo
        });

    } catch (error) {
        console.error("Update Expo Error:", error.message);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while updating Expo."
        });
    }
};


// =====================================
// DELETE EXPO (ORGANIZER)
// =====================================

const deleteExpo = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const deletedExpo = await Expo.findOneAndDelete({
            _id: id,
            organizer: req.user._id
        });

        if (!deletedExpo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found or you do not have permission to delete it."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Expo deleted successfully!",
            deletedExpo
        });

    } catch (error) {
        console.error("Delete Expo Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Server error while deleting Expo."
        });
    }
};


// =====================================
// PUBLISH EXPO (ORGANIZER)
// =====================================

const publishExpo = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const expo = await Expo.findOne({
            _id: id,
            organizer: req.user._id
        });

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found or you do not have permission to publish it."
            });
        }

        const invalidField = findInvalidEnumField(expo);
        if (invalidField) return invalidEnumResponse(res, invalidField);

        const requiredFields = [
            "title",
            "description",
            "category",
            "venue",
            "city",
            "startDate",
            "endDate",
            "registrationDeadline"
        ];

        for (const field of requiredFields) {
            if (
                expo[field] === undefined ||
                expo[field] === null ||
                (typeof expo[field] === "string" && !expo[field].trim())
            ) {
                return res.status(400).json({
                    success: false,
                    message: `Expo ${field} is required before publishing.`
                });
            }
        }

        const startDate = new Date(expo.startDate);
        const endDate = new Date(expo.endDate);
        const deadline = new Date(expo.registrationDeadline);

        if (
            !isValidDate(expo.startDate) ||
            !isValidDate(expo.endDate) ||
            !isValidDate(expo.registrationDeadline)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid Expo dates before publishing."
            });
        }

        if (endDate < startDate) {
            return res.status(400).json({
                success: false,
                message: "Expo end date cannot be before start date."
            });
        }

        if (deadline > startDate) {
            return res.status(400).json({
                success: false,
                message: "Registration deadline cannot be after Expo start date."
            });
        }

        expo.status = "Published";
        expo.isPublished = true;

        const publishedExpo = await expo.save();

        return res.status(200).json({
            success: true,
            message: "Expo published successfully!",
            expo: publishedExpo
        });

    } catch (error) {
        console.error("Publish Expo Error:", error.message);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while publishing Expo."
        });
    }
};


// =====================================
// UNPUBLISH EXPO (ORGANIZER)
// =====================================

const unpublishExpo = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Expo ID."
            });
        }

        const expo = await Expo.findOne({
            _id: id,
            organizer: req.user._id
        });

        if (!expo) {
            return res.status(404).json({
                success: false,
                message: "Expo not found or you do not have permission to unpublish it."
            });
        }

        const invalidField = findInvalidEnumField(expo);
        if (invalidField) return invalidEnumResponse(res, invalidField);

        expo.status = "Draft";
        expo.isPublished = false;

        const unpublishedExpo = await expo.save();

        return res.status(200).json({
            success: true,
            message: "Expo unpublished successfully!",
            expo: unpublishedExpo
        });

    } catch (error) {
        console.error("Unpublish Expo Error:", error.message);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while unpublishing Expo."
        });
    }
};


// =====================================
// SEARCH & FILTER EXPOS (PUBLIC)
// =====================================

const searchExpos = async (req, res) => {
    try {
        const {
            search,
            category,
            city,
            date,
            page = 1,
            limit = 10
        } = req.query;

        // Validate query text parameters
        for (const [key, value] of Object.entries({
            search,
            category,
            city,
            date
        })) {
            if (value !== undefined && typeof value !== "string") {
                return res.status(400).json({
                    success: false,
                    message: `${key} must be a valid string.`
                });
            }
        }

        // Validate pagination
        const currentPage = Number(page);
        const pageLimit = Number(limit);

        if (
            !Number.isInteger(currentPage) ||
            !Number.isInteger(pageLimit) ||
            currentPage < 1 ||
            pageLimit < 1 ||
            pageLimit > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Page must be at least 1 and limit must be between 1 and 100."
            });
        }

        // Only show Published Expos
        const filter = {
            status: "Published",
            isPublished: true
        };

        // Search by title, description, venue or city
        if (search && search.trim()) {
            const escapedSearch = escapeRegex(search.trim());

            filter.$or = [
                { title: { $regex: escapedSearch, $options: "i" } },
                { description: { $regex: escapedSearch, $options: "i" } },
                { venue: { $regex: escapedSearch, $options: "i" } },
                { city: { $regex: escapedSearch, $options: "i" } }
            ];
        }

        // Filter by category (case-insensitive exact match)
        if (category && category.trim()) {
            filter.category = {
                $regex: `^${escapeRegex(category.trim())}$`,
                $options: "i"
            };
        }

        // Filter by city (case-insensitive exact match)
        if (city && city.trim()) {
            filter.city = {
                $regex: `^${escapeRegex(city.trim())}$`,
                $options: "i"
            };
        }

        // Filter Expos by their complete date range
        if (date) {

            // Require YYYY-MM-DD format
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
                return res.status(400).json({
                    success: false,
                    message: "Date must be in YYYY-MM-DD format."
                });
            }

            const selectedDate = new Date(`${date}T00:00:00.000Z`);

            // Reject impossible dates such as 2027-02-30
            if (
                Number.isNaN(selectedDate.getTime()) ||
                selectedDate.toISOString().slice(0, 10) !== date
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid calendar date."
                });
            }

            // Start of the following day (UTC)
            const nextDate = new Date(selectedDate);
            nextDate.setUTCDate(nextDate.getUTCDate() + 1);

            // An Expo matches if its date range overlaps
            // any time during the selected calendar day.
            filter.startDate = {
                $lt: nextDate
            };

            filter.endDate = {
                $gte: selectedDate
            };
        }

        // Count matching Expos
        const totalExpos = await Expo.countDocuments(filter);

        // Pagination
        const totalPages = Math.ceil(totalExpos / pageLimit);
        const skip = (currentPage - 1) * pageLimit;

        // Fetch matching Expos
        const expos = await Expo.find(filter)
            .populate("organizer", "fullName")
            .sort({ startDate: 1 })
            .skip(skip)
            .limit(pageLimit);

        return res.status(200).json({
            success: true,
            message: "Expos fetched successfully!",
            filters: {
                search: search?.trim() || null,
                category: category?.trim() || null,
                city: city?.trim() || null,
                date: date || null
            },
            pagination: {
                currentPage,
                limit: pageLimit,
                totalExpos,
                totalPages,
                hasNextPage: currentPage < totalPages,
                hasPreviousPage: currentPage > 1
            },
            expos
        });

    } catch (error) {
        console.error("Search Expos Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Server error while searching Expos."
        });
    }
};


// =====================================
// EXPORT CONTROLLERS
// =====================================

module.exports = {
    createExpo,
    getMyExpos,
    getExpoById,
    updateExpo,
    deleteExpo,
    publishExpo,
    unpublishExpo,
    searchExpos
};
