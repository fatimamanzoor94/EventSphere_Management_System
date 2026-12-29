
const { body } = require("express-validator");

const SUPPORT_RULES = {
    subjectMin: 5,
    subjectMax: 100,
    descriptionMin: 20,
    descriptionMax: 1000
};

const SUPPORT_CATEGORIES = ["Account", "Expo", "Booth", "Session", "Payment", "Other"];
const SUPPORT_PRIORITIES = ["Low", "Medium", "High"];

const SUBJECT_MEANINGFUL_MESSAGE =
    "Please enter a meaningful subject (it must include letters, not only numbers or symbols).";
const DESCRIPTION_MEANINGFUL_MESSAGE =
    "Please describe the issue in words (at least 3 words, not only numbers or symbols).";

const supportLetterCount = (value) => (value.match(/\p{L}/gu) || []).length;

const supportWordTokens = (value) =>
    value.split(/\s+/u).filter((word) => /\p{L}/u.test(word));

const normalizeSupportWord = (value) =>
    value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

const isSingleRepeatedCharacter = (value) => {
    const compact = value.replace(/\s+/gu, "");

    if (!compact) {
        return false;
    }

    const characters = Array.from(compact);
    const first = characters[0].toLowerCase();

    return characters.every((character) => character.toLowerCase() === first);
};

const isSingleRepeatedWord = (value) => {
    const words = supportWordTokens(value);

    if (words.length < 2) {
        return false;
    }

    const first = normalizeSupportWord(words[0]);

    return Boolean(first) && words.every((word) => normalizeSupportWord(word) === first);
};

const hasMeaningfulSupportSubject = (value) => {
    const subject = String(value || "").trim();

    if (!subject || supportLetterCount(subject) < 3) {
        return false;
    }

    return !isSingleRepeatedCharacter(subject);
};

const hasMeaningfulSupportDescription = (value) => {
    const description = String(value || "").trim();

    if (
        !description ||
        supportLetterCount(description) < 10 ||
        supportWordTokens(description).length < 3
    ) {
        return false;
    }

    return !isSingleRepeatedCharacter(description) && !isSingleRepeatedWord(description);
};

const createTicketValidation = [
    body("subject")
        .trim()
        .notEmpty()
        .withMessage("Subject is required.")
        .bail()
        .isLength({ min: SUPPORT_RULES.subjectMin, max: SUPPORT_RULES.subjectMax })
        .withMessage(
            `Subject must be between ${SUPPORT_RULES.subjectMin} and ${SUPPORT_RULES.subjectMax} characters.`
        )
        .bail()
        .custom((value) => hasMeaningfulSupportSubject(value))
        .withMessage(SUBJECT_MEANINGFUL_MESSAGE),
    body("category")
        .customSanitizer((value) => (value === undefined ? "Other" : value))
        .isIn(SUPPORT_CATEGORIES)
        .withMessage(`Category must be one of: ${SUPPORT_CATEGORIES.join(", ")}.`),
    body("priority")
        .customSanitizer((value) => (value === undefined ? "Medium" : value))
        .isIn(SUPPORT_PRIORITIES)
        .withMessage("Priority must be Low, Medium or High."),
    body("description")
        .trim()
        .notEmpty()
        .withMessage("Description is required.")
        .bail()
        .isLength({ min: SUPPORT_RULES.descriptionMin, max: SUPPORT_RULES.descriptionMax })
        .withMessage(
            `Description must be between ${SUPPORT_RULES.descriptionMin} and ${SUPPORT_RULES.descriptionMax} characters.`
        )
        .bail()
        .custom((value) => hasMeaningfulSupportDescription(value))
        .withMessage(DESCRIPTION_MEANINGFUL_MESSAGE)
];

module.exports = {
    createTicketValidation,
    SUPPORT_RULES,
    SUPPORT_CATEGORIES,
    SUPPORT_PRIORITIES
};
