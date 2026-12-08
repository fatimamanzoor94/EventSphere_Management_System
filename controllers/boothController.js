
const mongoose = require("mongoose");

const Booth = require("../models/Booth");
const Hall = require("../models/Hall");
const Expo = require("../models/Expo");
const BoothReservation = require("../models/BoothReservation");
const AppError = require("../utils/AppError");
const { logActivity } = require("../utils/activity");
const { emitToRoom } = require("../utils/socket");
const { sendSuccess, sendFailure } = require("../utils/response");
const {
    BOOTH_RULES,
    BOOTH_STATUSES,
    normalizeCode,
    normalizeText,
    escapeRegex,
    hasAtMostTwoDecimals,
    expandBoothStatuses,
    rectanglesOverlap,
    mapRectangle
} = require("../utils/venueRules");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

const emitBoothChanged = (expoId, boothId, status) => {
    try {
        emitToRoom(`expo:${expoId}`, "booth:changed", { expoId, boothId, status });
    } catch (error) {
        console.error("Booth real-time emit failed:", error.message);
    }
};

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

// Serialize booth creation per hall in this process to avoid exceeding
// maxBoothCapacity when two requests arrive at the same time.
const hallLocks = new Map();
const withHallLock = async (hallId, task) => {
    const previous = hallLocks.get(hallId) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
        release = resolve;
    });
    hallLocks.set(hallId, current);
    await previous;
    try {
        return await task();
    } finally {
        release();
        if (hallLocks.get(hallId) === current) {
            hallLocks.delete(hallId);
        }
    }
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
                "You can only manage booths in your own expos.",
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

const getWriteContext = async (req, expoId, hallId) => {
    const expo = await Expo.findById(expoId);

    if (!expo) {
        throw new AppError("Expo not found.", 404);
    }

    const hall = await Hall.findById(hallId);

    if (!hall) {
        throw new AppError("Hall not found.", 404);
    }

    if (String(hall.expo) !== String(expoId)) {
        throw new AppError(
            "This Hall does not belong to the selected Expo.",
            400
        );
    }

    if (!canManageExpo(expo, req.user)) {
        throw new AppError(
            "You can only manage booths in your own expos.",
            403
        );
    }

    if (hall.status !== "Active") {
        throw new AppError("Cannot create a Booth in an inactive Hall.", 400);
    }

    return { expo, hall };
};

const boothValuesFrom = (source = {}, existing = null) => {
    const size = source.size || existing?.size || {};
    const location = source.location || existing?.location || {};
    const position = source.position || existing?.position || {};
    const layout = source.layout || existing?.layout || {};

    const read = (key, fallback) =>
        source[key] !== undefined ? source[key] : existing?.[key] ?? fallback;

    return {
        boothNumber:
            source.boothNumber !== undefined
                ? normalizeCode(source.boothNumber)
                : existing?.boothNumber || "",
        boothName:
            source.boothName !== undefined
                ? normalizeText(source.boothName)
                : existing?.boothName || "",
        description:
            source.description !== undefined
                ? normalizeText(source.description)
                : existing?.description || "",
        price: Number(read("price", 0)),
        width: Number(size.width ?? existing?.size?.width ?? 0),
        length: Number(size.length ?? existing?.size?.length ?? 0),
        location: {
            row:
                location.row !== undefined
                    ? normalizeCode(location.row)
                    : existing?.location?.row || "",
            column:
                location.column !== undefined
                    ? normalizeText(location.column)
                    : existing?.location?.column || ""
        },
        position: {
            x: Number(position.x ?? existing?.position?.x ?? 0),
            y: Number(position.y ?? existing?.position?.y ?? 0)
        },
        layout: {
            width: Number(layout.width ?? existing?.layout?.width ?? 86),
            height: Number(layout.height ?? existing?.layout?.height ?? 66),
            rotation: Number(layout.rotation ?? existing?.layout?.rotation ?? 0),
            shape: layout.shape || existing?.layout?.shape || "rect"
        },
        facilities: Array.isArray(source.facilities)
            ? source.facilities
                  .map((item) => normalizeText(item))
                  .filter(Boolean)
            : existing?.facilities || [],
        status: read("status", "Available") || "Available"
    };
};

const validateBoothValues = (values) => {
    if (
        values.boothNumber.length < BOOTH_RULES.numberMin ||
        values.boothNumber.length > BOOTH_RULES.numberMax ||
        !/^[A-Z0-9._-]+$/.test(values.boothNumber)
    ) {
        return `Booth number must be ${BOOTH_RULES.numberMin}-${BOOTH_RULES.numberMax} letters or numbers.`;
    }

    if (!Number.isFinite(values.price) || values.price <= 0) {
        return "Booth price must be greater than 0.";
    }

    if (values.price > BOOTH_RULES.priceMax) {
        return `Booth price cannot exceed ${BOOTH_RULES.priceMax}.`;
    }

    if (!hasAtMostTwoDecimals(values.price)) {
        return "Booth price cannot have more than 2 decimal places.";
    }

    if (
        !Number.isFinite(values.width) ||
        !Number.isFinite(values.length) ||
        values.width < BOOTH_RULES.dimensionMin ||
        values.width > BOOTH_RULES.dimensionMax ||
        values.length < BOOTH_RULES.dimensionMin ||
        values.length > BOOTH_RULES.dimensionMax
    ) {
        return `Booth width and length must be between ${BOOTH_RULES.dimensionMin} and ${BOOTH_RULES.dimensionMax}.`;
    }

    if (!/^[A-Z]$/.test(values.location.row)) {
        return "Row must be a single letter from A to Z.";
    }

    if (
        !/^\d+$/.test(values.location.column) ||
        Number(values.location.column) < BOOTH_RULES.columnMin ||
        Number(values.location.column) > BOOTH_RULES.columnMax
    ) {
        return `Column must be between ${BOOTH_RULES.columnMin} and ${BOOTH_RULES.columnMax}.`;
    }

    if (
        !Number.isFinite(values.position.x) ||
        !Number.isFinite(values.position.y) ||
        values.position.x < BOOTH_RULES.mapMin ||
        values.position.y < BOOTH_RULES.mapMin
    ) {
        return "Map X and Y must be zero or greater.";
    }

    if (
        values.facilities.length > BOOTH_RULES.facilitiesMax ||
        values.facilities.some(
            (item) => item.length > BOOTH_RULES.facilityLengthMax
        )
    ) {
        return `Add at most ${BOOTH_RULES.facilitiesMax} facilities, each ${BOOTH_RULES.facilityLengthMax} characters or fewer.`;
    }

    if (!BOOTH_STATUSES.includes(values.status)) {
        return "Invalid booth status.";
    }

    return null;
};

const assertCapacity = async (hall, additional, excludingId = null) => {
    const filter = { hall: hall._id };

    if (excludingId) {
        filter._id = { $ne: excludingId };
    }

    const count = await Booth.countDocuments(filter);

    if (count + additional > Number(hall.maxBoothCapacity)) {
        throw new AppError(
            `Hall is full - max ${hall.maxBoothCapacity} booths reached`,
            409
        );
    }
};

const assertHallArea = async (hall, areaDelta) => {
    const rows = await Booth.aggregate([
        { $match: { hall: hall._id } },
        { $group: { _id: null, total: { $sum: "$area" } } }
    ]);
    const used = rows[0]?.total || 0;

    if (used + areaDelta > Number(hall.totalArea)) {
        throw new AppError("Booth area exceeds the hall's total area.", 409);
    }
};

const assertUniqueNumber = async (hallId, boothNumber, excludingId = null) => {
    const filter = { hall: hallId, boothNumber };

    if (excludingId) {
        filter._id = { $ne: excludingId };
    }

    if (await Booth.exists(filter)) {
        throw new AppError("Booth number already exists in this hall.", 409);
    }
};

const assertUniqueLocation = async (
    hallId,
    location,
    excludingId = null
) => {
    const filter = {
        hall: hallId,
        "location.row": location.row,
        "location.column": location.column
    };

    if (excludingId) {
        filter._id = { $ne: excludingId };
    }

    if (await Booth.exists(filter)) {
        throw new AppError(
            "That row and column are already used in this hall.",
            409
        );
    }
};

const assertNoOverlap = async (hallId, rect, excludingId = null) => {
    const filter = { hall: hallId };

    if (excludingId) {
        filter._id = { $ne: excludingId };
    }

    const existing = await Booth.find(filter)
        .select("position layout")
        .lean();

    if (existing.some((booth) => rectanglesOverlap(mapRectangle(booth), rect))) {
        throw new AppError(
            "Booth position overlaps an existing booth on the map.",
            409
        );
    }
};

const boothDocument = (values, expoId, hallId) => ({
    expo: expoId,
    hall: hallId,
    boothNumber: values.boothNumber,
    boothName: values.boothName,
    description: values.description,
    size: { width: values.width, length: values.length },
    area: values.width * values.length,
    price: values.price,
    location: values.location,
    facilities: values.facilities,
    position: values.position,
    layout: values.layout,
    status: values.status
});

// ============================================
// 1. CREATE BOOTH
// ============================================

const createBooth = async (req, res, next) => {
    try {
        const values = boothValuesFrom(req.body);

        if (!isValidId(req.body.expo) || !isValidId(req.body.hall)) {
            return sendFailure(res, 400, "Invalid Expo or Hall ID.");
        }

        const invalid = validateBoothValues(values);

        if (invalid) {
            return sendFailure(res, 400, invalid);
        }

        const booth = await withHallLock(String(req.body.hall), async () => {
            const { hall } = await getWriteContext(
                req,
                req.body.expo,
                req.body.hall
            );

            await assertCapacity(hall, 1);
            await assertUniqueNumber(hall._id, values.boothNumber);
            await assertUniqueLocation(hall._id, values.location);
            await assertNoOverlap(hall._id, mapRectangle(values));
            await assertHallArea(hall, values.width * values.length);

            return Booth.create(boothDocument(values, req.body.expo, hall._id));
        });

        await logActivity(req, {
            action: "BOOTH_CREATED",
            entityType: "Booth",
            entityId: booth._id,
            description: `Booth ${booth.boothNumber} created`
        });

        emitBoothChanged(booth.expo, booth._id, booth.status);

        return sendSuccess(
            res,
            {
                message: "Booth created successfully.",
                data: { booth },
                booth
            },
            201
        );
    } catch (error) {
        if (error.code === 11000) {
            return sendFailure(
                res,
                409,
                "Booth number already exists in this hall."
            );
        }
        next(error);
    }
};

// ============================================
// 2. BULK CREATE BOOTHS
// ============================================

const bulkCreateBooths = async (req, res, next) => {
    try {
        const { expo, hall: hallId, booths } = req.body;

        if (!isValidId(expo) || !isValidId(hallId)) {
            return sendFailure(res, 400, "Invalid Expo or Hall ID.");
        }

        if (!Array.isArray(booths) || booths.length === 0) {
            return sendFailure(res, 400, "Provide at least one booth to create.");
        }

        const valuesList = booths.map((item) => boothValuesFrom(item));
        const invalid = valuesList.map(validateBoothValues).find(Boolean);

        if (invalid) {
            return sendFailure(res, 400, invalid);
        }

        const created = await withHallLock(String(hallId), async () => {
            const { hall } = await getWriteContext(req, expo, hallId);

            await assertCapacity(hall, valuesList.length);

            const numbers = new Set();
            const locations = new Set();
            const rectangles = [];

            for (const values of valuesList) {
                const locationKey = `${values.location.row}|${values.location.column}`;

                if (numbers.has(values.boothNumber)) {
                    throw new AppError(
                        "Booth numbers must be unique within this preview.",
                        409
                    );
                }
                if (locations.has(locationKey)) {
                    throw new AppError(
                        "Rows and columns must be unique within this preview.",
                        409
                    );
                }

                numbers.add(values.boothNumber);
                locations.add(locationKey);

                const rect = mapRectangle(values);
                if (rectangles.some((other) => rectanglesOverlap(other, rect))) {
                    throw new AppError(
                        "Booth positions must not overlap in this preview.",
                        409
                    );
                }
                rectangles.push(rect);
            }

            const duplicateNumbers = await Booth.find({
                hall: hall._id,
                boothNumber: { $in: [...numbers] }
            })
                .select("boothNumber")
                .lean();

            if (duplicateNumbers.length) {
                throw new AppError(
                    "Booth number already exists in this hall.",
                    409
                );
            }

            const duplicateLocations = await Booth.find({
                hall: hall._id,
                $or: valuesList.map((values) => ({
                    "location.row": values.location.row,
                    "location.column": values.location.column
                }))
            })
                .select("_id")
                .lean();

            if (duplicateLocations.length) {
                throw new AppError(
                    "That row and column are already used in this hall.",
                    409
                );
            }

            const existingBooths = await Booth.find({ hall: hall._id })
                .select("position layout")
                .lean();

            if (
                rectangles.some((rect) =>
                    existingBooths.some((booth) =>
                        rectanglesOverlap(mapRectangle(booth), rect)
                    )
                )
            ) {
                throw new AppError(
                    "Booth position overlaps an existing booth on the map.",
                    409
                );
            }

            const addedArea = valuesList.reduce(
                (sum, values) => sum + values.width * values.length,
                0
            );
            await assertHallArea(hall, addedArea);

            return Booth.insertMany(
                valuesList.map((values) =>
                    boothDocument(values, expo, hall._id)
                )
            );
        });

        await logActivity(req, {
            action: "BOOTH_BULK_CREATED",
            entityType: "Booth",
            entityId: created[0]?._id,
            description: `${created.length} booths created`
        });

        created.forEach((booth) =>
            emitBoothChanged(booth.expo, booth._id, booth.status)
        );

        return sendSuccess(
            res,
            {
                message: `${created.length} booths created successfully.`,
                data: { items: created, count: created.length },
                booths: created,
                count: created.length
            },
            201
        );
    } catch (error) {
        if (error.code === 11000) {
            return sendFailure(
                res,
                409,
                "Booth number already exists in this hall."
            );
        }
        next(error);
    }
};

// ============================================
// 3. LIST BOOTHS ACROSS MANAGED EXPOS
// ============================================

const listBooths = async (req, res, next) => {
    try {
        const expoIds = await getManagedExpoIds(req, req.query.expoId);
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const requestedLimit = Number.parseInt(req.query.limit, 10);
        const limit = [10, 25, 50].includes(requestedLimit) ? requestedLimit : 25;
        const order = req.query.order === "desc" ? "desc" : "asc";
        const filter = { expo: { $in: expoIds } };

        if (req.query.hallId) {
            if (!isValidId(req.query.hallId)) {
                throw new AppError("Invalid Hall ID.", 400);
            }
            filter.hall = req.query.hallId;
        }

        if (req.query.status) {
            const statuses = expandBoothStatuses(req.query.status);

            if (!statuses.length) {
                throw new AppError("Invalid booth status.", 400);
            }
            filter.status = { $in: statuses };
        }

        if (req.query.search) {
            const regex = new RegExp(escapeRegex(req.query.search), "i");
            const matchingHalls = await Hall.find({
                expo: { $in: expoIds },
                $or: [{ hallName: regex }, { hallCode: regex }]
            })
                .select("_id")
                .lean();

            filter.$or = [
                { boothNumber: regex },
                { boothName: regex },
                { description: regex },
                ...(matchingHalls.length
                    ? [{ hall: { $in: matchingHalls.map((hall) => hall._id) } }]
                    : [])
            ];
        }

        const sortFields = {
            boothNumber: "boothNumber",
            boothName: "boothName",
            price: "price",
            area: "area",
            status: "status",
            createdAt: "createdAt",
            hall: "hall"
        };
        const sortBy = sortFields[req.query.sortBy] || "boothNumber";

        const [total, booths, allMatching] = await Promise.all([
            Booth.countDocuments(filter),
            Booth.find(filter)
                .populate("expo", "title")
                .populate("hall", "hallName hallCode")
                .populate("assignedExhibitor", "fullName")
                .sort({ [sortBy]: order === "desc" ? -1 : 1, _id: 1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Booth.find(filter)
                .select("status price area")
                .lean()
        ]);

        const summary = {
            totalBooths: total,
            available: allMatching.filter(
                (booth) => booth.status === "Available"
            ).length,
            booked: allMatching.filter((booth) =>
                ["Booked", "Reserved", "Assigned", "Occupied"].includes(
                    booth.status
                )
            ).length,
            blocked: allMatching.filter((booth) =>
                ["Blocked", "Unavailable"].includes(booth.status)
            ).length,
            totalArea: allMatching.reduce(
                (sum, booth) => sum + (Number(booth.area) || 0),
                0
            ),
            totalValue: allMatching.reduce(
                (sum, booth) => sum + (Number(booth.price) || 0),
                0
            )
        };

        const totalPages = Math.ceil(total / limit) || 1;

        return sendSuccess(res, {
            message: "Booths fetched successfully.",
            data: {
                items: booths,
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
            booths,
            count: total
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// 4. GET ALL BOOTHS BY HALL (legacy)
// ============================================

const getBoothsByHall = async (req, res, next) => {
    try {
        const { hallId } = req.params;

        if (!isValidId(hallId)) {
            return sendFailure(res, 400, "Invalid Hall ID.");
        }

        const hall = await Hall.findById(hallId).populate(
            "expo",
            "organizer status isPublished"
        );

        if (!hall) {
            return sendFailure(res, 404, "Hall not found.");
        }

        assertCanViewExpo(hall.expo, req.user);

        const booths = await Booth.find({ hall: hallId })
            .populate("expo", "title")
            .populate("hall", "hallName hallCode")
            .populate("assignedExhibitor", "fullName")
            .sort({ boothNumber: 1 });

        return sendSuccess(res, {
            message: "Booths fetched successfully.",
            data: { booths },
            booths,
            count: booths.length
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// 5. GET SINGLE BOOTH
// ============================================

const getBoothById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return sendFailure(res, 400, "Invalid Booth ID.");
        }

        const booth = await Booth.findById(id)
            .populate("expo", "title organizer status isPublished")
            .populate("hall", "hallName hallCode")
            .populate("assignedExhibitor", "fullName");

        if (!booth) {
            return sendFailure(res, 404, "Booth not found.");
        }

        assertCanViewExpo(booth.expo, req.user);

        return sendSuccess(res, {
            message: "Booth fetched successfully.",
            data: { booth },
            booth
        });
    } catch (error) {
        next(error);
    }
};

// ============================================
// 6. UPDATE BOOTH
// ============================================

const updateBooth = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return sendFailure(res, 400, "Invalid Booth ID.");
        }

        const booth = await Booth.findById(id);

        if (!booth) {
            return sendFailure(res, 404, "Booth not found.");
        }

        const expo = await Expo.findById(booth.expo);

        if (!expo || !canManageExpo(expo, req.user)) {
            return sendFailure(
                res,
                403,
                "You can only manage booths in your own expos."
            );
        }

        const existingValues = boothValuesFrom({}, booth.toObject());
        const values = boothValuesFrom(req.body, booth.toObject());
        const invalid = validateBoothValues(values);

        if (invalid) {
            return sendFailure(res, 400, invalid);
        }

        const hall = await Hall.findById(booth.hall);

        if (!hall) {
            return sendFailure(res, 404, "Hall not found.");
        }

        if (
            values.boothNumber !== existingValues.boothNumber
        ) {
            await assertUniqueNumber(hall._id, values.boothNumber, booth._id);
        }

        if (
            values.location.row !== existingValues.location.row ||
            values.location.column !== existingValues.location.column
        ) {
            await assertUniqueLocation(hall._id, values.location, booth._id);
        }

        if (
            values.position.x !== existingValues.position.x ||
            values.position.y !== existingValues.position.y ||
            values.layout.width !== existingValues.layout.width ||
            values.layout.height !== existingValues.layout.height
        ) {
            await assertNoOverlap(
                hall._id,
                mapRectangle(values),
                booth._id
            );
        }

        const areaDelta =
            values.width * values.length -
            existingValues.width * existingValues.length;

        if (areaDelta > 0) {
            await assertHallArea(hall, areaDelta);
        }

        booth.boothNumber = values.boothNumber;
        booth.boothName = values.boothName;
        booth.description = values.description;
        booth.price = values.price;
        booth.size = { width: values.width, length: values.length };
        booth.area = values.width * values.length;
        booth.location = values.location;
        booth.facilities = values.facilities;
        booth.position = values.position;
        booth.layout = values.layout;
        booth.status = values.status;

        if (req.body.assignedExhibitor !== undefined) {
            booth.assignedExhibitor = req.body.assignedExhibitor || null;
        }

        // Keep booth state consistent with assignment.
        if (
            booth.assignedExhibitor &&
            ["Available", "Reserved", "Booked"].includes(booth.status)
        ) {
            booth.status = "Assigned";
        }

        await booth.save();

        await logActivity(req, {
            action: "BOOTH_UPDATED",
            entityType: "Booth",
            entityId: booth._id,
            description: `Booth ${booth.boothNumber} updated`
        });

        emitBoothChanged(booth.expo, booth._id, booth.status);

        return sendSuccess(res, {
            message: "Booth updated successfully.",
            data: { booth },
            booth
        });
    } catch (error) {
        if (error.code === 11000) {
            return sendFailure(
                res,
                409,
                "Booth number already exists in this hall."
            );
        }
        next(error);
    }
};

// ============================================
// 7. DELETE BOOTH
// ============================================

const deleteBooth = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return sendFailure(res, 400, "Invalid Booth ID.");
        }

        const booth = await Booth.findById(id);

        if (!booth) {
            return sendFailure(res, 404, "Booth not found.");
        }

        const expo = await Expo.findById(booth.expo);

        if (!expo || !canManageExpo(expo, req.user)) {
            return sendFailure(
                res,
                403,
                "You can only manage booths in your own expos."
            );
        }

        // Historical Cancelled/Rejected requests must not block deletion.
        const activeReservations = await BoothReservation.countDocuments({
            booth: id,
            status: { $in: ["Pending", "Approved"] }
        });

        if (activeReservations > 0) {
            return sendFailure(
                res,
                409,
                "Cannot delete this Booth while it has pending or approved reservations."
            );
        }

        // Historical Rejected/Cancelled records are intentionally preserved.
        await booth.deleteOne();

        await logActivity(req, {
            action: "BOOTH_DELETED",
            entityType: "Booth",
            entityId: booth._id,
            description: `Booth ${booth.boothNumber} deleted`
        });

        emitBoothChanged(booth.expo, booth._id, "Deleted");

        return sendSuccess(res, {
            message: "Booth deleted successfully.",
            data: { id: booth._id }
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createBooth,
    bulkCreateBooths,
    listBooths,
    getBoothsByHall,
    getBoothById,
    updateBooth,
    deleteBooth
};
