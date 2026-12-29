const mongoose = require("mongoose");

const Expo = require("../models/Expo");
const Hall = require("../models/Hall");
const Booth = require("../models/Booth");
const {
    HALL_STATUSES,
    BOOTH_STATUSES,
    expandBoothStatuses,
    escapeRegex
} = require("../utils/venueRules");
const {
    resolveExportFormat,
    formatCsvDateTime,
    csvSafeCell
} = require("../utils/csv");
const {
    createWorkbook,
    addSheet,
    sendWorkbook,
    textCell,
    currencyCell,
    formatDateTimePK
} = require("../utils/excel");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));

const HALL_SORT_FIELDS = {
    hallName: "hallName",
    hallCode: "hallCode",
    totalArea: "totalArea",
    maxBoothCapacity: "maxBoothCapacity",
    status: "status",
    createdAt: "createdAt"
};

const BOOTH_SORT_FIELDS = {
    boothNumber: "boothNumber",
    boothName: "boothName",
    price: "price",
    area: "area",
    status: "status",
    createdAt: "createdAt",
    hall: "hall"
};

const ALLOWED_BOOTH_FILTERS = [...new Set([...BOOTH_STATUSES, "Booked", "Blocked"])];

const text = (value, max = 120) => {
    if (value === null || value === undefined) return "";
    return String(value).trim().slice(0, max);
};

const readVenueQuery = (req) => {
    const q = req.query || {};

    const format = resolveExportFormat(q.format);
    if (!format) {
        return { error: "Invalid export format. Use xlsx or csv." };
    }

    const expoId = text(q.expoId);
    if (expoId && !isValidId(expoId)) {
        return { error: "Invalid Expo ID." };
    }

    const hallId = text(q.hallId);
    if (hallId && !isValidId(hallId)) {
        return { error: "Invalid Hall ID." };
    }

    const hallStatus = text(q.hallStatus);
    if (hallStatus && !HALL_STATUSES.includes(hallStatus)) {
        return { error: "Invalid hall status." };
    }

    const boothStatus = text(q.boothStatus);
    if (
        boothStatus &&
        !ALLOWED_BOOTH_FILTERS.includes(boothStatus) &&
        !boothStatus
            .split(",")
            .map((part) => part.trim())
            .every((part) => ALLOWED_BOOTH_FILTERS.includes(part))
    ) {
        return { error: "Invalid booth status." };
    }

    const hallSearch = text(q.hallSearch);
    const boothSearch = text(q.boothSearch);
    if (
        String(q.hallSearch ?? "").trim().length > 120 ||
        String(q.boothSearch ?? "").trim().length > 120
    ) {
        return { error: "Search text cannot exceed 120 characters." };
    }

    const rawHallSort = text(q.hallSortBy) || "hallName";
    const rawBoothSort = text(q.boothSortBy) || "boothNumber";
    if (!HALL_SORT_FIELDS[rawHallSort]) {
        return { error: "Invalid hall sort field." };
    }
    if (!BOOTH_SORT_FIELDS[rawBoothSort]) {
        return { error: "Invalid booth sort field." };
    }

    const hallOrder = text(q.hallOrder) || "asc";
    const boothOrder = text(q.boothOrder) || "asc";
    if (!["asc", "desc"].includes(hallOrder) || !["asc", "desc"].includes(boothOrder)) {
        return { error: "Order must be asc or desc." };
    }

    return {
        format,
        expoId,
        hallId,
        hallStatus,
        boothStatus,
        hallSearch,
        boothSearch,
        hallSortBy: HALL_SORT_FIELDS[rawHallSort],
        boothSortBy: BOOTH_SORT_FIELDS[rawBoothSort],
        hallOrder,
        boothOrder
    };
};

const resolveExpoScope = async (req, expoId) => {
    if (expoId) {
        const expo = await Expo.findById(expoId).select("title organizer").lean();
        if (!expo) {
            return { error: { status: 404, message: "Expo not found." } };
        }
        if (
            req.user?.role !== "Admin" &&
            String(expo.organizer) !== String(req.user?._id)
        ) {
            return {
                error: {
                    status: 403,
                    message: "You can only export venues for your own expos."
                }
            };
        }
        return { expoIds: [expo._id], selectedExpo: expo };
    }

    const filter = req.user?.role === "Admin" ? {} : { organizer: req.user?._id };
    const expos = await Expo.find(filter).select("_id").lean();
    return { expoIds: expos.map((expo) => expo._id), selectedExpo: null };
};

const loadVenueData = async (query, expoIds) => {
    if (!expoIds.length) {
        return { halls: [], booths: [] };
    }

    const hallFilter = { expo: { $in: expoIds } };
    if (query.hallStatus) hallFilter.status = query.hallStatus;
    if (query.hallSearch) {
        const regex = new RegExp(escapeRegex(query.hallSearch), "i");
        hallFilter.$or = [
            { hallName: regex },
            { hallCode: regex },
            { description: regex }
        ];
    }

    const boothFilter = { expo: { $in: expoIds } };
    if (query.hallId) boothFilter.hall = query.hallId;
    if (query.boothStatus) {
        const statuses = expandBoothStatuses(query.boothStatus);
        if (!statuses.length) {
            return { error: { status: 400, message: "Invalid booth status." } };
        }
        boothFilter.status = { $in: statuses };
    }
    if (query.boothSearch) {
        const regex = new RegExp(escapeRegex(query.boothSearch), "i");
        const matchingHalls = await Hall.find({
            expo: { $in: expoIds },
            $or: [{ hallName: regex }, { hallCode: regex }]
        })
            .select("_id")
            .lean();

        boothFilter.$or = [
            { boothNumber: regex },
            { boothName: regex },
            { description: regex },
            ...(matchingHalls.length
                ? [{ hall: { $in: matchingHalls.map((hall) => hall._id) } }]
                : [])
        ];
    }

    const [halls, booths] = await Promise.all([
        Hall.find(hallFilter)
            .populate("expo", "title")
            .sort({
                [query.hallSortBy]: query.hallOrder === "desc" ? -1 : 1,
                _id: 1
            })
            .lean(),
        Booth.find(boothFilter)
            .populate("expo", "title")
            .populate("hall", "hallName hallCode")
            .populate("assignedExhibitor", "fullName")
            .sort({
                [query.boothSortBy]: query.boothOrder === "desc" ? -1 : 1,
                _id: 1
            })
            .lean()
    ]);

    const hallIds = halls.map((hall) => hall._id);
    const countRows = hallIds.length
        ? await Booth.aggregate([
              { $match: { hall: { $in: hallIds } } },
              { $group: { _id: "$hall", count: { $sum: 1 } } }
          ])
        : [];
    const countByHall = new Map(
        countRows.map((row) => [String(row._id), Number(row.count) || 0])
    );

    return {
        halls: halls.map((hall) => ({
            ...hall,
            boothCount: countByHall.get(String(hall._id)) || 0
        })),
        booths
    };
};

const numberCell = (value, options = {}) => {
    if (value === null || value === undefined || value === "") {
        return textCell(null, { empty: options.empty ?? "—" });
    }
    const number = Number(value);
    if (!Number.isFinite(number)) {
        return textCell(value, { empty: options.empty ?? "—" });
    }
    return { value: number, numFmt: "#,##0.##", wrap: false };
};

const expoTitle = (row) => row.expo?.title || "—";

const hallDisplayName = (hall) =>
    hall ? [hall.hallName, hall.hallCode ? `(${hall.hallCode})` : ""].filter(Boolean).join(" ") : "—";

const boothArea = (booth) => {
    if (booth.area !== null && booth.area !== undefined && booth.area !== "") {
        return Number(booth.area);
    }
    const width = Number(booth.size?.width);
    const length = Number(booth.size?.length);
    return Number.isFinite(width) && Number.isFinite(length) ? width * length : null;
};

const facilitiesText = (booth) =>
    Array.isArray(booth.facilities) ? booth.facilities.join(", ") : "";

const HALL_EXPORT_COLUMNS = [
    { header: "Expo", value: expoTitle, minWidth: 18, maxWidth: 32 },
    { header: "Hall", key: "hallName", minWidth: 16, maxWidth: 32 },
    { header: "Hall Code", key: "hallCode", minWidth: 12, maxWidth: 18 },
    { header: "Status", key: "status", minWidth: 11, maxWidth: 14 },
    { header: "Total Area (sq m)", cell: (_value, hall) => numberCell(hall.totalArea), minWidth: 16, maxWidth: 20 },
    { header: "Max Booth Capacity", cell: (_value, hall) => numberCell(hall.maxBoothCapacity), minWidth: 16, maxWidth: 20 },
    { header: "Booths Created", key: "boothCount", format: "integer", minWidth: 13, maxWidth: 16 },
    { header: "Description", key: "description", wrap: true, minWidth: 24, maxWidth: 48 },
    { header: "Created At", key: "createdAt", format: "datetime", minWidth: 20, maxWidth: 24 }
];

const BOOTH_EXPORT_COLUMNS = [
    { header: "Expo", value: expoTitle, minWidth: 18, maxWidth: 32 },
    { header: "Hall", value: (booth) => hallDisplayName(booth.hall), minWidth: 16, maxWidth: 28 },
    { header: "Booth Number", key: "boothNumber", minWidth: 13, maxWidth: 18 },
    { header: "Booth Name", key: "boothName", minWidth: 16, maxWidth: 30 },
    { header: "Status", key: "status", minWidth: 11, maxWidth: 14 },
    { header: "Area (sq m)", cell: (_value, booth) => numberCell(boothArea(booth)), minWidth: 12, maxWidth: 16 },
    { header: "Price (PKR)", cell: (_value, booth) => currencyCell(booth.price), minWidth: 14, maxWidth: 18 },
    { header: "Facilities", value: facilitiesText, wrap: true, minWidth: 22, maxWidth: 44 },
    {
        header: "Assigned Exhibitor",
        value: (booth) => booth.assignedExhibitor?.fullName || "Unassigned",
        minWidth: 18,
        maxWidth: 30
    },
    { header: "Description", key: "description", wrap: true, minWidth: 24, maxWidth: 48 },
    { header: "Created At", key: "createdAt", format: "datetime", minWidth: 20, maxWidth: 24 }
];

const HALL_CSV_HEADERS = [
    "Expo",
    "Hall",
    "Hall Code",
    "Status",
    "Total Area (sq m)",
    "Max Booth Capacity",
    "Booths Created",
    "Description",
    "Created At"
];

const BOOTH_CSV_HEADERS = [
    "Expo",
    "Hall",
    "Booth Number",
    "Booth Name",
    "Status",
    "Area (sq m)",
    "Price (PKR)",
    "Facilities",
    "Assigned Exhibitor",
    "Description",
    "Created At"
];

const csvNumber = (value) => {
    if (value === null || value === undefined || value === "") return "—";
    const number = Number(value);
    return Number.isFinite(number) ? number.toFixed(2).replace(/\.00$/, "") : "—";
};

const sendVenueCsv = (res, filenameBase, scopeLine, hallRows, boothRows) => {
    const lines = [];

    const pushBlock = (title, headers, rows, emptyText) => {
        if (lines.length) lines.push("");
        lines.push(csvSafeCell(title));
        lines.push(csvSafeCell(scopeLine));
        lines.push(headers.map(csvSafeCell).join(","));
        if (!rows.length) {
            lines.push(csvSafeCell(emptyText));
            return;
        }
        rows.forEach((row) => lines.push(row.map(csvSafeCell).join(",")));
    };

    pushBlock(
        "HALLS",
        HALL_CSV_HEADERS,
        hallRows,
        "No halls match the current filters."
    );
    pushBlock(
        "BOOTHS",
        BOOTH_CSV_HEADERS,
        boothRows,
        "No booths match the current filters."
    );

    const payload = Buffer.from(`\uFEFF${lines.join("\r\n")}\r\n`, "utf8");
    res.status(200);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.csv"`);
    res.setHeader("Content-Length", payload.length);
    res.setHeader("Cache-Control", "no-store");
    res.end(payload);
};

/**
 * Unified venue export for organizers and admins.
 * GET /api/v1/venue/export?format=xlsx|csv&expoId=&hallStatus=&hallSearch=...
 * Applies the same authorization scope and filters as GET /halls and /booths.
 */
const exportVenue = async (req, res, next) => {
    try {
        const query = readVenueQuery(req);
        if (query.error) {
            return res.status(400).json({ success: false, message: query.error });
        }

        const scope = await resolveExpoScope(req, query.expoId);
        if (scope.error) {
            return res.status(scope.error.status).json({
                success: false,
                message: scope.error.message
            });
        }

        const loaded = await loadVenueData(query, scope.expoIds);
        if (loaded.error) {
            return res.status(loaded.error.status).json({
                success: false,
                message: loaded.error.message
            });
        }

        const { halls, booths } = loaded;
        const stamp = new Date().toISOString().slice(0, 10);
        const filenameBase = `venue-export-${stamp}`;
        const scopeLine = `Exported: ${formatDateTimePK(new Date())} (PKT) · ${
            scope.selectedExpo?.title || "All expos"
        }`;

        if (query.format === "csv") {
            const hallRows = halls.map((hall) => [
                expoTitle(hall),
                hall.hallName || "—",
                hall.hallCode || "—",
                hall.status || "—",
                csvNumber(hall.totalArea),
                csvNumber(hall.maxBoothCapacity),
                hall.boothCount ?? 0,
                hall.description || "—",
                formatCsvDateTime(hall.createdAt)
            ]);
            const boothRows = booths.map((booth) => [
                expoTitle(booth),
                hallDisplayName(booth.hall),
                booth.boothNumber || "—",
                booth.boothName || "—",
                booth.status || "—",
                csvNumber(boothArea(booth)),
                csvNumber(booth.price),
                facilitiesText(booth) || "—",
                booth.assignedExhibitor?.fullName || "Unassigned",
                booth.description || "—",
                formatCsvDateTime(booth.createdAt)
            ]);
            return sendVenueCsv(res, filenameBase, scopeLine, hallRows, boothRows);
        }

        const workbook = createWorkbook();
        addSheet(workbook, {
            name: "Halls",
            title: "EventSphere Venue Export — Halls",
            subtitle: scopeLine,
            columns: HALL_EXPORT_COLUMNS,
            rows: halls,
            emptyText: "No halls match the current filters."
        });
        addSheet(workbook, {
            name: "Booths",
            title: "EventSphere Venue Export — Booths",
            subtitle: scopeLine,
            columns: BOOTH_EXPORT_COLUMNS,
            rows: booths,
            emptyText: "No booths match the current filters."
        });
        return await sendWorkbook(res, workbook, filenameBase);
    } catch (error) {
        next(error);
    }
};

module.exports = { exportVenue };
