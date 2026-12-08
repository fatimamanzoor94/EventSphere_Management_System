
// ============================================
// SHARED HALL / BOOTH RULES
// ============================================

const HALL_RULES = Object.freeze({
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

const BOOTH_RULES = Object.freeze({
    numberMin: 1,
    numberMax: 10,
    nameMax: 60,
    descriptionMax: 300,
    priceMinExclusive: 0,
    priceMax: 100000000,
    dimensionMin: 1,
    dimensionMax: 100,
    columnMin: 1,
    columnMax: 100,
    mapMin: 0,
    facilitiesMax: 15,
    facilityLengthMax: 30
});

const HALL_STATUSES = ["Active", "Inactive"];

// Legacy values are kept for existing records. Booked/Blocked are the
// organizer-facing aliases requested by the upgraded venue workspace.
const BOOTH_STATUSES = [
    "Available",
    "Reserved",
    "Booked",
    "Assigned",
    "Occupied",
    "Blocked",
    "Unavailable"
];

const AVAILABLE_STATUSES = ["Available"];
const BOOKED_STATUSES = ["Booked", "Reserved", "Assigned", "Occupied"];
const BLOCKED_STATUSES = ["Blocked", "Unavailable"];
const BOOKED_DIRECTORY_STATUSES = [
    "Booked",
    "Reserved",
    "Assigned",
    "Occupied"
];

const isBookedStatus = (status) => BOOKED_STATUSES.includes(status);
const isBlockedStatus = (status) => BLOCKED_STATUSES.includes(status);
const isAvailableStatus = (status) => AVAILABLE_STATUSES.includes(status);

/** Translate one UI status into every legacy value that means the same thing. */
const expandBoothStatus = (status) => {
    const value = String(status || "").trim();

    if (value === "Booked") return [...BOOKED_STATUSES];
    if (value === "Blocked") return [...BLOCKED_STATUSES];
    if (BOOTH_STATUSES.includes(value)) return [value];

    return [];
};

const expandBoothStatuses = (value) => {
    const values = Array.isArray(value)
        ? value
        : String(value || "")
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean);

    return [...new Set(values.flatMap(expandBoothStatus))];
};

const hasAtMostTwoDecimals = (value) => {
    const text = String(value ?? "").trim();
    return /^\d+(?:\.\d{1,2})?$/.test(text);
};

const normalizeCode = (value) => String(value ?? "").trim().toUpperCase();
const normalizeText = (value) => String(value ?? "").trim();

const escapeRegex = (value) =>
    String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Rectangles touch at the edge without being treated as an overlap. */
const rectanglesOverlap = (a, b) =>
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;

const mapRectangle = (booth) => {
    const layout = booth?.layout || {};
    const width = Number(layout.width) || 86;
    const height = Number(layout.height) || 66;

    return {
        x: Number(booth?.position?.x) || 0,
        y: Number(booth?.position?.y) || 0,
        width,
        height
    };
};

module.exports = {
    HALL_RULES,
    BOOTH_RULES,
    HALL_STATUSES,
    BOOTH_STATUSES,
    AVAILABLE_STATUSES,
    BOOKED_STATUSES,
    BLOCKED_STATUSES,
    BOOKED_DIRECTORY_STATUSES,
    isBookedStatus,
    isBlockedStatus,
    isAvailableStatus,
    expandBoothStatus,
    expandBoothStatuses,
    hasAtMostTwoDecimals,
    normalizeCode,
    normalizeText,
    escapeRegex,
    rectanglesOverlap,
    mapRectangle
};
