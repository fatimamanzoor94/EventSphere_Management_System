
const { body, query } = require("express-validator");

const {
    HALL_RULES,
    HALL_STATUSES
} = require("../utils/venueRules");

const NAME_MESSAGE = `Hall name must be ${HALL_RULES.nameMin}-${HALL_RULES.nameMax} characters.`;
const CODE_MESSAGE = `Hall code must be ${HALL_RULES.codeMin}-${HALL_RULES.codeMax} uppercase letters or numbers.`;
const DESCRIPTION_MESSAGE = `Description cannot exceed ${HALL_RULES.descriptionMax} characters.`;
const AREA_MESSAGE = `Hall area must be between ${HALL_RULES.areaMin} and ${HALL_RULES.areaMax}.`;
const CAPACITY_MESSAGE = `Max booths must be between ${HALL_RULES.capacityMin} and ${HALL_RULES.capacityMax}.`;

const hallFieldRules = ({ required = true } = {}) => {
    const withPresence = (chain) =>
        required ? chain : chain.optional({ nullable: true });

    return [
        withPresence(body("hallName"))
            .trim()
            .isLength({ min: HALL_RULES.nameMin, max: HALL_RULES.nameMax })
            .withMessage(NAME_MESSAGE),
        withPresence(body("hallCode"))
            .trim()
            .customSanitizer((value) => String(value ?? "").toUpperCase())
            .isLength({ min: HALL_RULES.codeMin, max: HALL_RULES.codeMax })
            .withMessage(CODE_MESSAGE)
            .matches(/^[A-Z0-9]+$/)
            .withMessage(CODE_MESSAGE),
        body("description")
            .optional({ nullable: true })
            .trim()
            .isLength({ max: HALL_RULES.descriptionMax })
            .withMessage(DESCRIPTION_MESSAGE),
        withPresence(body("totalArea"))
            .isFloat({ min: HALL_RULES.areaMin, max: HALL_RULES.areaMax })
            .withMessage(AREA_MESSAGE),
        withPresence(body("maxBoothCapacity"))
            .isInt({ min: HALL_RULES.capacityMin, max: HALL_RULES.capacityMax })
            .withMessage(CAPACITY_MESSAGE),
        body("status")
            .optional({ nullable: true })
            .isIn(HALL_STATUSES)
            .withMessage("Hall status must be Active or Inactive."),
        body("layout")
            .optional({ nullable: true })
            .isObject()
            .withMessage("Hall layout must be an object.")
    ];
};

const createHallValidation = [
    body("expo")
        .isMongoId()
        .withMessage("Invalid Expo ID."),
    ...hallFieldRules({ required: true })
];

const updateHallValidation = hallFieldRules({ required: false });

const listHallValidation = [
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
        .isIn(HALL_STATUSES)
        .withMessage("Hall status must be Active or Inactive."),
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
        .isIn(["hallName", "hallCode", "totalArea", "maxBoothCapacity", "status", "createdAt"])
        .withMessage("Invalid hall sort field."),
    query("order")
        .optional({ nullable: true })
        .isIn(["asc", "desc"])
        .withMessage("Order must be asc or desc.")
];

module.exports = {
    createHallValidation,
    updateHallValidation,
    listHallValidation
};
