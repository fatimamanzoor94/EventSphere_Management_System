
const mongoose = require("mongoose");

const Hall = require("../models/Hall");
const Expo = require("../models/Expo");
const Booth = require("../models/Booth");
const AppError = require("../utils/AppError");
const { logActivity } = require("../utils/activity");
const { sendSuccess, sendFailure } = require("../utils/response");
const {
    HALL_RULES,
    HALL_STATUSES,
    normalizeCode,
    normalizeText,
    escapeRegex
} = require("../utils/venueRules");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

/** Organizers may only touch their own expos; Admin has platform-wide access. */
const canManageExpo = (expo, user) => {
    if (!user) return false;
    if (user.role === "Admin") return true;
    return String(expo.organizer) === String(user._id);
};

const expoIsPublic = (expo) =>
    expo && expo.status === "Published" && expo.isPublished === true;

const assertCanViewExpo = (expo, user) => {
    if (expoIsPublic(expo)) return;
    if (user && canManageExpo(expo, user)) return;
    throw new AppError("Expo not found.", 404);
};

const getManagedExpoIds = async (req, expoId) => {
    if (expoId) {
        if (!isValidId(expoId)) {
            throw new AppError("Invalid Expo ID.", 400);
        }

        const expo = await Expo.findById(expoId).select("organizer");

        if (!expo) {
            throw new AppError("Expo not found.", 404);
        }

        if (!canManageExpo(expo, req.user)) {
            throw new AppError(
                "You can only manage halls in your own expos.",
                403
            );
        }

        return [expo._id];
    }

    const filter =
        req.user?.role === "Admin" ? {} : { organizer: req.user?._id };
    const expos = await Expo.find(filter).select("_id").lean();

    return expos.map((expo) => expo._id);
};

const parseListOptions = (query) => {
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const requestedLimit = Number.parseInt(query.limit, 10);
    const limit = [10, 25, 50].includes(requestedLimit) ? requestedLimit : 25;
    const order = query.order === "desc" ? "desc" : "asc";

    return { page, limit, order };
};

const hallSortFields = {
    hallName: "hallName",
    hallCode: "hallCode",
    totalArea: "totalArea",
    maxBoothCapacity: "maxBoothCapacity",
    status: "status",
    createdAt: "createdAt"
};

// ============================================
// 1. CREATE HALL
// ============================================

const createHall = async (req, res, next) => {
    try {
        const {
            expo,
            hallName,
            hallCode,
            description,
            totalArea,
            maxBoothCapacity,
            layout
        } = req.body;

        if (!isValidId(expo)) {
            return sendFailure(res, 400, "Invalid Expo ID.");
        }

        const existingExpo = await Expo.findById(expo);

        if (!existingExpo) {
            return sendFailure(res, 404, "Expo not found.");
        }

        if (!canManageExpo(existingExpo, req.user)) {
            return sendFailure(
                res,
                403,
                "You can only manage halls in your own expos."
            );
        }

        const hall = await Hall.create({
            expo,
            hallName: normalizeText(hallName),
            hallCode: normalizeCode(hallCode),
            description: normalizeText(description),
            totalArea: Number(totalArea),
            maxBoothCapacity: Number(maxBoothCapacity),
            layout: layout || {}
        });

        await logActivity(req, {
            action: "HALL_CREATED",
            entityType: "Hall",
            entityId: hall._id,
            description: `Hall ${hall.hallCode} created`
        });

        return sendSuccess(
            res,
            {
                message: "Hall created successfully.",
                data: { hall },
                hall
            },
            201
        );
    } catch (error) {
        if (error.code === 11000) {
            return sendFailure(res, 409, "Hall code already exists in this expo");
        }
        next(error);
    }
};

// ============================================
// 2. LIST HALLS ACROSS MANAGED EXPOS
// ============================================

const listHalls = async (req, res, next) => {
    try {
        const expoIds = await getManagedExpoIds(req, req.query.expoId);
        const { page, limit, order } = parseListOptions(req.query);
        const sortBy = hallSortFields[req.query.sortBy] || "hallName";
        const filter = { expo: { $in: expoIds } };

        if (req.query.hallId) {
            if (!isValidId(req.query.hallId)) {
                throw new AppError("Invalid Hall ID.", 400);
            }
            filter._id = req.query.hallId;
        }

        if (req.query.status) {
            if (!HALL_STATUSES.includes(req.query.status)) {
                throw new AppError("Invalid hall status.", 400);
            }
            filter.status = req.query.status;
        }

        if (req.query.search) {
            const regex = new RegExp(escapeRegex(req.query.search), "i");
            filter.$or = [
                { hallName: regex },
                { hallCode: regex },
                { description: regex }
            ];
        }

        const [total, halls, allMatching] = await Promise.all([
            Hall.countDocuments(filter),
            Hall.find(filter)
                .populate("expo", "title")
                .sort({ [sortBy]: order === "desc" ? -1 : 1, _id: 1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Hall.find(filter)
                .select("_id status maxBoothCapacity totalArea")
                .lean()
        ]);

        const hallIds = allMatching.map((hall) => hall._id);
        const countRows = hallIds.length
            ? await Booth.aggregate([
                  { $match: { hall: { $in: hallIds } } },
                  { $group: { _id: "$hall", count: { $sum: 1 } } }
              ])
            : [];
        const counts = new Map(
            countRows.map((row) => [String(row._id), row.count])
        );

        const items = halls.map((hall) => ({
            ...hall,
            boothCount: counts.get(String(hall._id)) || 0
        }));

        const summary = {
            totalHalls: total,
            activeHalls: allMatching.filter(
                (hall) => hall.status === "Active"
            ).length,
            inactiveHalls: allMatching.filter(
                (hall) => hall.status === "Inactive"
            ).length,
            totalCapacity: allMatching.reduce(
                (sum, hall) => sum + (Number(hall.maxBoothCapacity) || 0),
                0
            ),
            totalArea: allMatching.reduce(
                (sum, hall) => sum + (Number(hall.totalArea) || 0),
                0
            ),
            totalBooths: hallIds.reduce(
                (sum, id) => sum + (counts.get(String(id)) || 0),
                0
            )
        };

        const totalPages = Math.ceil(total / limit) || 1;

        return sendSuccess(res, {
            message: "Halls fetched successfully.",
            data: {
                items,
                pagination: {
                    currentPage: page,
                    limit,
                    total,
                    totalPages,
                    hasNextPage: page < totalPages,
                    hasPreviousPage: page > 1
                },
                summary
            },
            halls: items,
            count: total
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// 3. GET ALL HALLS OF AN EXPO (legacy)
// ============================================

const getHallsByExpo = async (req, res, next) => {
    try {
        const { expoId } = req.params;

        if (!isValidId(expoId)) {
            return sendFailure(res, 400, "Invalid Expo ID.");
        }

        const expo = await Expo.findById(expoId).select(
            "organizer status isPublished"
        );

        if (!expo) {
            return sendFailure(res, 404, "Expo not found.");
        }

        assertCanViewExpo(expo, req.user);

        const halls = await Hall.find({ expo: expoId })
            .populate("expo", "title")
            .sort({ createdAt: 1 });

        return sendSuccess(res, {
            message: "Halls fetched successfully.",
            data: { halls },
            halls,
            count: halls.length
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// 4. GET SINGLE HALL
// ============================================

const getHallById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return sendFailure(res, 400, "Invalid Hall ID.");
        }

        const hall = await Hall.findById(id).populate(
            "expo",
            "title organizer status isPublished"
        );

        if (!hall) {
            return sendFailure(res, 404, "Hall not found.");
        }

        assertCanViewExpo(hall.expo, req.user);

        return sendSuccess(res, {
            message: "Hall fetched successfully.",
            data: { hall },
            hall
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// 5. UPDATE HALL
// ============================================

const updateHall = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return sendFailure(res, 400, "Invalid Hall ID.");
        }

        const hall = await Hall.findById(id);

        if (!hall) {
            return sendFailure(res, 404, "Hall not found.");
        }

        const expo = await Expo.findById(hall.expo);

        if (!expo || !canManageExpo(expo, req.user)) {
            return sendFailure(
                res,
                403,
                "You can only manage halls in your own expos."
            );
        }

        const nextCapacity =
            req.body.maxBoothCapacity === undefined
                ? Number(hall.maxBoothCapacity)
                : Number(req.body.maxBoothCapacity);

        if (
            !Number.isFinite(nextCapacity) ||
            nextCapacity < HALL_RULES.capacityMin ||
            nextCapacity > HALL_RULES.capacityMax
        ) {
            return sendFailure(res, 400, "Max booths must be between 1 and 1000.");
        }

        const boothCount = await Booth.countDocuments({ hall: hall._id });

        if (boothCount > nextCapacity) {
            return sendFailure(
                res,
                409,
                `Hall is full - max ${nextCapacity} booths reached`
            );
        }

        const allowedFields = [
            "hallName",
            "hallCode",
            "description",
            "totalArea",
            "maxBoothCapacity",
            "status",
            "layout"
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                hall[field] = req.body[field];
            }
        }

        if (req.body.hallName !== undefined) {
            hall.hallName = normalizeText(req.body.hallName);
        }
        if (req.body.hallCode !== undefined) {
            hall.hallCode = normalizeCode(req.body.hallCode);
        }
        if (req.body.description !== undefined) {
            hall.description = normalizeText(req.body.description);
        }
        if (req.body.totalArea !== undefined) {
            hall.totalArea = Number(req.body.totalArea);
        }
        hall.maxBoothCapacity = nextCapacity;

        await hall.save();

        await logActivity(req, {
            action: "HALL_UPDATED",
            entityType: "Hall",
            entityId: hall._id,
            description: `Hall ${hall.hallCode} updated`
        });

        return sendSuccess(res, {
            message: "Hall updated successfully.",
            data: { hall },
            hall
        });
    } catch (error) {
        if (error.code === 11000) {
            return sendFailure(res, 409, "Hall code already exists in this expo");
        }
        next(error);
    }
};

// ============================================
// 6. DELETE HALL
// ============================================

const deleteHall = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return sendFailure(res, 400, "Invalid Hall ID.");
        }

        const hall = await Hall.findById(id);

        if (!hall) {
            return sendFailure(res, 404, "Hall not found.");
        }

        const expo = await Expo.findById(hall.expo);

        if (!expo || !canManageExpo(expo, req.user)) {
            return sendFailure(
                res,
                403,
                "You can only manage halls in your own expos."
            );
        }

        const boothCount = await Booth.countDocuments({ hall: hall._id });

        if (boothCount > 0) {
            return sendFailure(
                res,
                409,
                "This hall still has booths. Remove its booths before deleting the hall."
            );
        }

        await hall.deleteOne();

        await logActivity(req, {
            action: "HALL_DELETED",
            entityType: "Hall",
            entityId: hall._id,
            description: `Hall ${hall.hallCode} deleted`
        });

        return sendSuccess(res, {
            message: "Hall deleted successfully.",
            data: { id: hall._id }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createHall,
    listHalls,
    getHallsByExpo,
    getHallById,
    updateHall,
    deleteHall
};
