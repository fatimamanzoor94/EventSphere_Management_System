
const { body, query } = require("express-validator");

const {
    BOOTH_RULES,
    BOOTH_STATUSES,
    hasAtMostTwoDecimals,
    normalizeCode
} = require("../utils/venueRules");

const NUMBER_MESSAGE = `Booth number must be ${BOOTH_RULES.numberMin}-${BOOTH_RULES.numberMax} letters or numbers.`;
const NAME_MESSAGE = `Booth name cannot exceed ${BOOTH_RULES.nameMax} characters.`;
const DESCRIPTION_MESSAGE = `Description cannot exceed ${BOOTH_RULES.descriptionMax} characters.`;
const PRICE_MESSAGE = `Price must be greater than 0, at most ${BOOTH_RULES.priceMax} and have no more than 2 decimal places.`;
const DIMENSION_MESSAGE = `Width and length must be between ${BOOTH_RULES.dimensionMin} and ${BOOTH_RULES.dimensionMax}.`;
const ROW_MESSAGE = "Row must be a single letter from A to Z.";
const COLUMN_MESSAGE = `Column must be between ${BOOTH_RULES.columnMin} and ${BOOTH_RULES.columnMax}.`;
const MAP_MESSAGE = "Map X and Y must be zero or greater.";
const FACILITIES_MESSAGE = `Add at most ${BOOTH_RULES.facilitiesMax} facilities, each ${BOOTH_RULES.facilityLengthMax} characters or fewer.`;

const withPresence = (chain, required) =>
    required ? chain : chain.optional({ nullable: true });

const boothFieldRules = ({ prefix = "", required = true } = {}) => {
    const field = (name) => `${prefix}${name}`;

    return [
        withPresence(body(field("boothNumber")), required)
            .trim()
            .customSanitizer(normalizeCode)
            .isLength({
                min: BOOTH_RULES.numberMin,
                max: BOOTH_RULES.numberMax
            })
            .withMessage(NUMBER_MESSAGE)
            .matches(/^[A-Z0-9._-]+$/)
            .withMessage(NUMBER_MESSAGE),
        body(field("boothName"))
            .optional({ nullable: true })
            .trim()
            .isLength({ max: BOOTH_RULES.nameMax })
            .withMessage(NAME_MESSAGE),
        body(field("description"))
            .optional({ nullable: true })
            .trim()
            .isLength({ max: BOOTH_RULES.descriptionMax })
            .withMessage(DESCRIPTION_MESSAGE),
        withPresence(body(field("price")), required)
            .trim()
            .custom(hasAtMostTwoDecimals)
            .withMessage(PRICE_MESSAGE)
            .bail()
            .custom((value) => {
                const price = Number(value);
                return (
                    price > BOOTH_RULES.priceMinExclusive &&
                    price <= BOOTH_RULES.priceMax
                );
            })
            .withMessage(PRICE_MESSAGE),
        withPresence(body(field("size")), required)
            .isObject()
            .withMessage("Booth size must include width and length."),
        withPresence(body(`${field("size")}.width`), required)
            .isFloat({
                min: BOOTH_RULES.dimensionMin,
                max: BOOTH_RULES.dimensionMax
            })
            .withMessage(DIMENSION_MESSAGE),
        withPresence(body(`${field("size")}.length`), required)
            .isFloat({
                min: BOOTH_RULES.dimensionMin,
                max: BOOTH_RULES.dimensionMax
            })
            .withMessage(DIMENSION_MESSAGE),
        withPresence(body(field("location")), required)
            .isObject()
            .withMessage("Booth location must include row and column."),
        withPresence(body(`${field("location")}.row`), required)
            .trim()
            .matches(/^[A-Z]$/)
            .withMessage(ROW_MESSAGE),
        withPresence(body(`${field("location")}.column`), required)
            .isInt({
                min: BOOTH_RULES.columnMin,
                max: BOOTH_RULES.columnMax
            })
            .withMessage(COLUMN_MESSAGE),
        withPresence(body(field("position")), required)
            .isObject()
            .withMessage("Booth map position must include X and Y."),
        withPresence(body(`${field("position")}.x`), required)
            .isFloat({ min: BOOTH_RULES.mapMin })
            .withMessage(MAP_MESSAGE),
        withPresence(body(`${field("position")}.y`), required)
            .isFloat({ min: BOOTH_RULES.mapMin })
            .withMessage(MAP_MESSAGE),
        body(`${field("layout")}.width`)
            .optional({ nullable: true })
            .isFloat({ min: 1, max: 500 })
            .withMessage("Layout width must be between 1 and 500."),
        body(`${field("layout")}.height`)
            .optional({ nullable: true })
            .isFloat({ min: 1, max: 500 })
            .withMessage("Layout height must be between 1 and 500."),
        body(`${field("layout")}.shape`)
            .optional({ nullable: true })
            .isIn(["rect", "circle", "polygon"])
            .withMessage("Invalid layout shape."),
        body(field("facilities"))
            .optional({ nullable: true })
            .isArray({ max: BOOTH_RULES.facilitiesMax })
            .withMessage(FACILITIES_MESSAGE),
        body(`${field("facilities")}.*`)
            .optional({ nullable: true })
            .trim()
            .isLength({
                min: 1,
                max: BOOTH_RULES.facilityLengthMax
            })
            .withMessage(FACILITIES_MESSAGE),
        body(field("status"))
            .optional({ nullable: true })
            .isIn(BOOTH_STATUSES)
            .withMessage("Invalid booth status.")
    ];
};

const createBoothValidation = [
    body("expo")
        .isMongoId()
        .withMessage("Invalid Expo ID."),
    body("hall")
        .isMongoId()
        .withMessage("Invalid Hall ID."),
    ...boothFieldRules({ required: true })
];

const updateBoothValidation = boothFieldRules({ required: false });

const bulkBoothValidation = [
    body("expo")
        .isMongoId()
        .withMessage("Invalid Expo ID."),
    body("hall")
        .isMongoId()
        .withMessage("Invalid Hall ID."),
    body("booths")
        .isArray({ min: 1, max: 50 })
        .withMessage("Provide between 1 and 50 booths to create."),
    ...boothFieldRules({ prefix: "booths.*.", required: true })
];

const listBoothValidation = [
    query("expoId")
        .optional({ nullable: true })
        .custom((value) => !value || /^[a-f\d]{24}$/i.test(String(value)))
        .withMessage("Invalid Expo ID."),
    query("hallId")
        .optional({ nullable: true })
        .custom((value) => !value || /^[a-f\d]{24}$/i.test(String(value)))
        .withMessage("Invalid Hall ID."),
    query("status")
        .optional({ nullable: true })
        .isIn([...BOOTH_STATUSES, "Booked", "Blocked"])
        .withMessage("Invalid booth status."),
    query("search")
        .optional({ nullable: true })
        .isLength({ max: 120 })
        .withMessage("Search text cannot exceed 120 characters."),
    query("page")
        .optional({ nullable: true })
        .isInt({ min: 1 })
        .withMessage("Page must be 1 or greater."),
    query("limit")
        .optional({ nullable: true })
        .isIn(["10", "25", "50"])
        .withMessage("Limit must be 10, 25 or 50."),
    query("sortBy")
        .optional({ nullable: true })
        .isIn([
            "boothNumber",
            "boothName",
            "price",
            "area",
            "status",
            "createdAt",
            "hall"
        ])
        .withMessage("Invalid booth sort field."),
    query("order")
        .optional({ nullable: true })
        .isIn(["asc", "desc"])
        .withMessage("Order must be asc or desc.")
];

module.exports = {
    createBoothValidation,
    updateBoothValidation,
    bulkBoothValidation,
    listBoothValidation
};
