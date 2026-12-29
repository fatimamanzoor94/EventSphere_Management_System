
/* Shared client-side rules for the organizer venue workspace.
 * These mirror backend/validators/hall.validator.js and booth.validator.js. */

export const HALL_RULES = Object.freeze({
    nameMin: 3,
    nameMax: 60,
    codeMin: 2,
    codeMax: 12,
    descriptionMax: 300,
    areaMin: 0,
    areaMax: 1000000,
    capacityMin: 1,
    capacityMax: 1000
});

export const BOOTH_RULES = Object.freeze({
    numberMin: 1,
    numberMax: 10,
    nameMax: 60,
    descriptionMax: 300,
    priceMax: 100000000,
    dimensionMin: 1,
    dimensionMax: 100,
    columnMin: 1,
    columnMax: 100,
    mapMin: 0,
    facilitiesMax: 15,
    facilityLengthMax: 30
});

export const HALL_STATUSES = ["Active", "Inactive"];
export const BOOTH_STATUSES = [
    "Available",
    "Reserved",
    "Booked",
    "Assigned",
    "Occupied",
    "Blocked",
    "Unavailable"
];
export const BOOTH_FILTER_STATUSES = [
    "Available",
    "Reserved",
    "Booked",
    "Blocked",
    "Assigned",
    "Occupied",
    "Unavailable"
];
export const QUICK_FACILITIES = [
    "Electricity",
    "Wi-Fi",
    "Table",
    "Chairs",
    "Spotlight",
    "Storage",
    "Branding wall"
];

export const PAGE_SIZES = [10, 25, 50];

const asText = (value) => String(value ?? "").trim();

const asNumber = (value) => {
    if (value === "" || value === null || value === undefined) return NaN;
    return Number(value);
};

const hasTwoDecimals = (value) => /^\d+(?:\.\d{1,2})?$/.test(asText(value));

export const formatPricePreview = (value) => {
    const price = asNumber(value);
    if (!Number.isFinite(price)) return "PKR 0";

    return new Intl.NumberFormat("en-PK", {
        style: "currency",
        currency: "PKR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(price);
};

export const formatAreaPreview = (width, length) => {
    const w = asNumber(width);
    const l = asNumber(length);
    if (!Number.isFinite(w) || !Number.isFinite(l)) return "—";
    return `${w} × ${l} = ${w * l} m²`;
};

export const validateHall = (form = {}, { currentBoothCount = 0 } = {}) => {
    const errors = {};
    const name = asText(form.hallName);
    const code = asText(form.hallCode).toUpperCase();
    const description = asText(form.description);
    const area = asNumber(form.totalArea);
    const capacity = asNumber(form.maxBoothCapacity);

    if (name.length < HALL_RULES.nameMin || name.length > HALL_RULES.nameMax) {
        errors.hallName = `Hall name must be ${HALL_RULES.nameMin}-${HALL_RULES.nameMax} characters.`;
    }

    if (
        code.length < HALL_RULES.codeMin ||
        code.length > HALL_RULES.codeMax ||
        !/^[A-Z0-9]+$/.test(code)
    ) {
        errors.hallCode = `Hall code must be ${HALL_RULES.codeMin}-${HALL_RULES.codeMax} uppercase letters or numbers.`;
    }

    if (description.length > HALL_RULES.descriptionMax) {
        errors.description = `Description cannot exceed ${HALL_RULES.descriptionMax} characters.`;
    }

    if (
        !Number.isFinite(area) ||
        area < HALL_RULES.areaMin ||
        area > HALL_RULES.areaMax
    ) {
        errors.totalArea = `Hall area must be between ${HALL_RULES.areaMin} and ${HALL_RULES.areaMax}.`;
    }

    if (
        !Number.isInteger(capacity) ||
        capacity < HALL_RULES.capacityMin ||
        capacity > HALL_RULES.capacityMax
    ) {
        errors.maxBoothCapacity = `Max booths must be between ${HALL_RULES.capacityMin} and ${HALL_RULES.capacityMax}.`;
    } else if (capacity < currentBoothCount) {
        errors.maxBoothCapacity = `Hall is full - max ${capacity} booths reached`;
    }

    return errors;
};

export const validateBooth = (form = {}) => {
    const errors = {};
    const number = asText(form.boothNumber).toUpperCase();
    const name = asText(form.boothName);
    const description = asText(form.description);
    const price = asText(form.price);
    const width = asNumber(form.width ?? form.size?.width);
    const length = asNumber(form.length ?? form.size?.length);
    const row = asText(form.row ?? form.location?.row).toUpperCase();
    const column = asText(form.column ?? form.location?.column);
    const x = asNumber(form.x ?? form.position?.x);
    const y = asNumber(form.y ?? form.position?.y);
    const facilities = Array.isArray(form.facilities)
        ? form.facilities
        : String(form.facilities || "")
              .split(",")
              .map(asText)
              .filter(Boolean);

    if (!asText(form.hall)) {
        errors.hall = "Choose a hall.";
    }

    if (
        number.length < BOOTH_RULES.numberMin ||
        number.length > BOOTH_RULES.numberMax ||
        !/^[A-Z0-9._-]+$/.test(number)
    ) {
        errors.boothNumber = `Booth number must be ${BOOTH_RULES.numberMin}-${BOOTH_RULES.numberMax} letters or numbers.`;
    }

    if (name.length > BOOTH_RULES.nameMax) {
        errors.boothName = `Booth name cannot exceed ${BOOTH_RULES.nameMax} characters.`;
    }

    if (description.length > BOOTH_RULES.descriptionMax) {
        errors.description = `Description cannot exceed ${BOOTH_RULES.descriptionMax} characters.`;
    }

    if (
        !hasTwoDecimals(price) ||
        asNumber(price) <= 0 ||
        asNumber(price) > BOOTH_RULES.priceMax
    ) {
        errors.price = `Price must be greater than 0, at most ${BOOTH_RULES.priceMax} and have no more than 2 decimal places.`;
    }

    if (
        !Number.isFinite(width) ||
        !Number.isFinite(length) ||
        width < BOOTH_RULES.dimensionMin ||
        width > BOOTH_RULES.dimensionMax ||
        length < BOOTH_RULES.dimensionMin ||
        length > BOOTH_RULES.dimensionMax
    ) {
        errors.width = `Width and length must be between ${BOOTH_RULES.dimensionMin} and ${BOOTH_RULES.dimensionMax}.`;
        errors.length = errors.width;
    }

    if (!/^[A-Z]$/.test(row)) {
        errors.row = "Row must be a single letter from A to Z.";
    }

    if (
        !/^\d+$/.test(column) ||
        Number(column) < BOOTH_RULES.columnMin ||
        Number(column) > BOOTH_RULES.columnMax
    ) {
        errors.column = `Column must be between ${BOOTH_RULES.columnMin} and ${BOOTH_RULES.columnMax}.`;
    }

    if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < BOOTH_RULES.mapMin ||
        y < BOOTH_RULES.mapMin
    ) {
        errors.position = "Map X and Y must be zero or greater.";
    }

    if (
        facilities.length > BOOTH_RULES.facilitiesMax ||
        facilities.some((item) => asText(item).length > BOOTH_RULES.facilityLengthMax)
    ) {
        errors.facilities = `Add at most ${BOOTH_RULES.facilitiesMax} facilities, each ${BOOTH_RULES.facilityLengthMax} characters or fewer.`;
    }

    return errors;
};

export const firstErrorKey = (errors = {}) => Object.keys(errors)[0] || null;

const escapeCsvCell = (value) => {
    let text = value === null || value === undefined ? "" : String(value);

    // Prevent spreadsheet formula injection from user-entered venue text.
    if (/^[\s]*[=+\-@\t\r]/.test(text)) {
        text = `'${text}`;
    }

    if (/[",\n\r]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
    }

    return text;
};

export const buildVenueCsv = (halls = [], booths = []) => {
    const header = [
        "Type",
        "Expo",
        "Hall",
        "Hall code",
        "Booth number",
        "Booth name",
        "Row",
        "Column",
        "Width (m)",
        "Length (m)",
        "Area (m²)",
        "Price (PKR)",
        "Status",
        "Facilities",
        "Capacity",
        "Description"
    ];

    const hallRows = halls.map((hall) => [
        "Hall",
        hall.expo?.title || "",
        hall.hallName || "",
        hall.hallCode || "",
        "",
        "",
        "",
        "",
        "",
        "",
        hall.totalArea ?? "",
        "",
        hall.status || "",
        "",
        hall.maxBoothCapacity ?? "",
        hall.description || ""
    ]);

    const boothRows = booths.map((booth) => [
        "Booth",
        booth.expo?.title || "",
        booth.hall?.hallName || "",
        booth.hall?.hallCode || "",
        booth.boothNumber || "",
        booth.boothName || "",
        booth.location?.row || "",
        booth.location?.column || "",
        booth.size?.width ?? "",
        booth.size?.length ?? "",
        booth.area ?? "",
        booth.price ?? "",
        booth.status || "",
        (booth.facilities || []).join("; "),
        "",
        booth.description || ""
    ]);

    return [header, ...hallRows, ...boothRows]
        .map((row) => row.map(escapeCsvCell).join(","))
        .join("\r\n");
};

export const downloadCsv = (filename, csv) => {
    const blob = new Blob(["\ufeff", csv], {
        type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
};
