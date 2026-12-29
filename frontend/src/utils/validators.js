/* ============================================================
   SHARED CLIENT VALIDATION HELPERS
   Mirrors the backend registration rules so the form can show
   field-level errors without waiting for a server round trip.
   ============================================================ */

export const NAME_MESSAGE =
    "Full name must be 2-60 characters and contain only letters, spaces, apostrophes, hyphens or periods.";
export const EMAIL_MESSAGE = "Please enter a valid email address.";
export const ROLE_MESSAGE =
    "Please select a valid role: Organizer, Exhibitor or Attendee.";
export const SUPPORT_SUBJECT_MEANINGFUL_MESSAGE =
    "Please enter a meaningful subject (it must include letters, not only numbers or symbols).";
export const SUPPORT_DESCRIPTION_MEANINGFUL_MESSAGE =
    "Please describe the issue in words (at least 3 words, not only numbers or symbols).";
export const PROFILE_NAME_MESSAGE =
    "Full name must be 2-60 characters and contain only letters, spaces, apostrophes, hyphens or periods.";
export const PROFILE_NAME_REPEATED_MESSAGE =
    "Full name cannot be a single repeated character.";
export const PROFILE_PHONE_MESSAGE =
    "Enter a valid Pakistani phone number (03XXXXXXXXX, +923XXXXXXXXX or 00923XXXXXXXXX).";
export const PROFILE_ORGANIZATION_MESSAGE =
    "Organization must be 80 characters or fewer and contain at least 2 letters.";
export const PROFILE_AVATAR_URL_MESSAGE =
    "Enter a valid http or https image URL without spaces.";
export const PROFILE_AVATAR_PREVIEW_MESSAGE =
    "This link doesn't look like a valid image.";
export const PROFILE_BIO_MESSAGE =
    "Bio must be 10-300 characters and contain letters, not only numbers or symbols.";
export const PROFILE_BIO_REPEATED_MESSAGE =
    "Bio cannot be a single repeated character or word.";

export const PUBLIC_ROLES = ["Organizer", "Exhibitor", "Attendee"];

// Visual order used when focusing the first invalid field after submit.
export const FIELD_ORDER = [
    "role",
    "fullName",
    "email",
    "password",
    "confirmPassword",
    "privacyPolicyAccepted",
    "termsAccepted",
    "marketingConsent"
];

export const UI_FIELDS = new Set(FIELD_ORDER);
export const KNOWN_ERROR_KEYS = new Set([...FIELD_ORDER, "_body"]);

// Popular domains used for soft typo suggestions. These are intentionally
// limited to common consumer providers to avoid false positives on corporate
// or educational email domains.
export const POPULAR_EMAIL_DOMAINS = [
    "gmail.com",
    "yahoo.com",
    "outlook.com",
    "hotmail.com",
    "icloud.com",
    "live.com",
    "proton.me",
    "protonmail.com"
];

const commonPasswords = new Set(
    [
        "123456", "1234567", "12345678", "123456789", "1234567890",
        "12345678901", "12345", "1234567a", "1234qwer", "1q2w3e4r",
        "1qaz2wsx", "admin", "admin123", "adminadmin", "administrator",
        "aesop", "australia", "baseball", "batman", "buster", "charlie",
        "chicken1", "computer", "cookie", "donald", "dragon", "football",
        "freedom", "gaming", "guest", "hockey", "iloveyou", "internet",
        "jennifer", "jordan23", "letmein", "login", "lol123", "loveme",
        "master", "michael", "monkey", "mustang", "mygirl", "ninja",
        "nobody", "pass123", "pass1234", "password", "password1",
        "password123", "password1234", "password!1", "pepper", "princess",
        "purple", "qwerty", "qwerty1", "qwerty12", "qwerty123", "qwertyui",
        "qwertyuiop", "recovery", "robert", "rocket", "samantha", "shadow",
        "soccer", "sony", "starwars", "startup", "summer2023", "sunshine",
        "superman", "system", "taylor", "temp123", "test", "test123",
        "test1234", "testpass", "thomas", "tigger", "trustno1", "united",
        "user", "user123", "welcome", "welcome1", "welcome123", "whatever",
        "wordpass", "zaq12wsx"
    ].map((value) => value.toLowerCase())
);

const simpleSequences = [
    "12345678", "23456789", "34567890", "87654321", "98765432",
    "abcdefgh", "bcdefghi", "qwertyui", "qwertyuiop", "asdfghjkl",
    "zxcvbnm", "1qaz2wsx"
];

const disposableDomains = new Set([
    "10minutemail.com",
    "dispostable.com",
    "guerrillamail.com",
    "mailinator.com",
    "shrugger.com",
    "tempmail.com",
    "throwawaymail.com",
    "trashmail.com"
]);

const SPECIAL_CHARACTERS = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/;
const EMAIL_BLOCKED_CHARACTERS = /[<>"(),;:[\]\\]/;

/* ---------- Normalization ---------- */

export const normalizeText = (value) =>
    typeof value === "string"
        ? value.normalize("NFC").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()
        : "";

export const normalizeFullName = (value) => normalizeText(value);
export const normalizeEmail = (value) => normalizeText(value).toLowerCase();

const byteLength = (value) =>
    typeof TextEncoder === "function"
        ? new TextEncoder().encode(value).length
        : unescape(encodeURIComponent(value)).length;

/* ---------- Error normalization ---------- */

export const toMessageArray = (value) => {
    if (Array.isArray(value)) {
        return value.filter((item) => typeof item === "string" && item.trim()).map(String);
    }

    return typeof value === "string" && value.trim() ? [value] : [];
};

export const getFieldMessages = (errors, field) => toMessageArray(errors?.[field]);

export const getFirstInvalidField = (errors) =>
    FIELD_ORDER.find((field) => getFieldMessages(errors, field).length > 0) || null;

export const getUnknownErrorMessages = (errors) => {
    if (!errors || typeof errors !== "object" || Array.isArray(errors)) {
        return [];
    }

    return Object.entries(errors).flatMap(([key, value]) =>
        KNOWN_ERROR_KEYS.has(key) ? [] : toMessageArray(value)
    );
};

/* ---------- Email typo suggestions ---------- */

export const levenshteinDistance = (left, right) => {
    const a = String(left || "");
    const b = String(right || "");

    if (a === b) {
        return 0;
    }

    if (!a.length) {
        return b.length;
    }

    if (!b.length) {
        return a.length;
    }

    let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

    for (let i = 1; i <= a.length; i += 1) {
        const current = [i];

        for (let j = 1; j <= b.length; j += 1) {
            const substitution = previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
            current[j] = Math.min(
                previous[j] + 1,
                current[j - 1] + 1,
                substitution
            );
        }

        previous = current;
    }

    return previous[b.length];
};

export const suggestEmailDomain = (email) => {
    const normalized = normalizeEmail(email);
    const pieces = normalized.split("@");

    if (pieces.length !== 2) {
        return null;
    }

    const [localPart, domain] = pieces;

    if (!localPart || !domain || POPULAR_EMAIL_DOMAINS.includes(domain)) {
        return null;
    }

    let closest = null;
    let bestDistance = Infinity;

    for (const popularDomain of POPULAR_EMAIL_DOMAINS) {
        const distance = levenshteinDistance(domain, popularDomain);

        if (distance < bestDistance) {
            closest = popularDomain;
            bestDistance = distance;
            if (distance === 1) {
                break;
            }
        }
    }

    if (!closest || bestDistance > 2) {
        return null;
    }

    return {
        value: `${localPart}@${closest}`,
        domain: closest,
        message: `Did you mean ${localPart}@${closest}?`
    };
};

/* ---------- Field validators (return an array of messages) ---------- */

export const validateFullName = (value) => {
    const name = normalizeFullName(value);

    if (!name) {
        return ["Full name is required."];
    }

    if (
        name.length < 2 ||
        name.length > 60 ||
        !/^[\p{L}][\p{L}\p{M}'\-. ]*[\p{L}]$/u.test(name) ||
        /([\p{L}\p{M}'\-. ])\1{2,}/u.test(name)
    ) {
        return [NAME_MESSAGE];
    }

    return [];
};

export const validateEmail = (value) => {
    const email = normalizeEmail(value);

    if (!email) {
        return ["Email address is required."];
    }

    if (email.length > 254) {
        return ["Email address must not exceed 254 characters."];
    }

    const pieces = email.split("@");
    const localPart = pieces[0] || "";
    const domain = pieces[1] || "";
    const tld = domain.split(".").pop() || "";

    const shapeIsValid =
        pieces.length === 2 &&
        localPart.length > 0 &&
        localPart.length <= 64 &&
        domain.length > 0 &&
        !localPart.startsWith(".") &&
        !localPart.endsWith(".") &&
        !email.includes("..") &&
        !EMAIL_BLOCKED_CHARACTERS.test(email) &&
        /^[a-z]{2,}$/.test(tld) &&
        /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i.test(
            email
        );

    if (!shapeIsValid) {
        return [EMAIL_MESSAGE];
    }

    if (disposableDomains.has(domain)) {
        return ["Disposable email addresses are not allowed."];
    }

    return [];
};

const formatList = (items) => {
    if (items.length === 1) {
        return items[0];
    }

    if (items.length === 2) {
        return `${items[0]} and ${items[1]}`;
    }

    return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
};

const passwordParts = ({ email, fullName }) => {
    const parts = [];
    const emailValue = normalizeEmail(email);

    if (emailValue.includes("@")) {
        const localPart = emailValue.split("@")[0].toLowerCase();

        if (localPart.length >= 3) {
            parts.push(localPart);
        }

        localPart.split(/[^\p{L}\p{M}\d]+/u).forEach((piece) => {
            if (piece.length >= 3) {
                parts.push(piece);
            }
        });
    }

    const name = normalizeFullName(fullName).toLowerCase();

    if (name.length >= 3) {
        parts.push(name);
    }

    name.split(/[^\p{L}\p{M}]+/u).forEach((piece) => {
        if (piece.length >= 3) {
            parts.push(piece);
        }
    });

    return [...new Set(parts)];
};

const hasSimpleSequence = (value) => {
    const lower = value.toLowerCase();

    if (simpleSequences.some((sequence) => lower.includes(sequence))) {
        return true;
    }

    for (let index = 0; index + 4 < lower.length; index += 1) {
        const first = lower.charCodeAt(index);
        const second = lower.charCodeAt(index + 1);
        const third = lower.charCodeAt(index + 2);
        const fourth = lower.charCodeAt(index + 3);
        const fifth = lower.charCodeAt(index + 4);

        if (
            (second === first + 1 && third === second + 1 &&
                fourth === third + 1 && fifth === fourth + 1) ||
            (second === first - 1 && third === second - 1 &&
                fourth === third - 1 && fifth === fourth - 1)
        ) {
            return true;
        }
    }

    return false;
};

export const validatePassword = (value, { email = "", fullName = "" } = {}) => {
    const password = typeof value === "string" ? value : "";

    if (!password) {
        return ["Password is required."];
    }

    const messages = [];

    if (password.length < 8 || password.length > 64) {
        messages.push("Password must be 8-64 characters long.");
    }

    if (byteLength(password) > 72) {
        messages.push("Password must not exceed 72 bytes.");
    }

    const missing = [];
    if (!/[A-Z]/.test(password)) {
        missing.push("uppercase letter");
    }
    if (!/[a-z]/.test(password)) {
        missing.push("lowercase letter");
    }
    if (!/\d/.test(password)) {
        missing.push("digit");
    }
    if (!SPECIAL_CHARACTERS.test(password)) {
        missing.push("special character");
    }

    if (missing.length) {
        messages.push(`Password must include at least one ${formatList(missing)}.`);
    }

    if (/\s/.test(password)) {
        messages.push("Password must not contain whitespace.");
    }

    if (commonPasswords.has(password.toLowerCase())) {
        messages.push("Please choose a stronger password; it is too common.");
    }

    const lower = password.toLowerCase();
    if (passwordParts({ email, fullName }).some((part) => lower.includes(part))) {
        messages.push("Password must not contain your email name or full name.");
    }

    if (/^(.)\1+$/.test(password) || hasSimpleSequence(password)) {
        messages.push("Password must not be a repeated or sequential pattern.");
    }

    return messages;
};

export const passwordChecklist = (value) => {
    const password = typeof value === "string" ? value : "";

    return {
        length: password.length >= 8 && password.length <= 64,
        uppercase: /[A-Z]/.test(password),
        lowercase: /[a-z]/.test(password),
        number: /\d/.test(password),
        special: SPECIAL_CHARACTERS.test(password),
        noSpaces: password.length > 0 && !/\s/.test(password)
    };
};

export const validateConfirmPassword = (value, password) => {
    if (!value) {
        return ["Please confirm your password."];
    }

    if (value !== password) {
        return ["Passwords do not match."];
    }

    return [];
};

export const validateRole = (value) =>
    PUBLIC_ROLES.includes(value) ? [] : [ROLE_MESSAGE];

const consentMessages = {
    privacyPolicyAccepted: "You must accept the privacy policy.",
    termsAccepted: "You must accept the terms of service."
};

export const validateConsent = (value, field) =>
    value === true ? [] : [consentMessages[field] || "This consent is required."];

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

export const hasMeaningfulSupportSubject = (value) => {
    const subject = String(value || "").trim();

    if (!subject || supportLetterCount(subject) < 3) {
        return false;
    }

    return !isSingleRepeatedCharacter(subject);
};

export const hasMeaningfulSupportDescription = (value) => {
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

/* ---------- Profile update validation ---------- */

export const PROFILE_FIELD_ORDER = [
    "fullName",
    "phone",
    "organization",
    "avatar",
    "bio"
];

export const normalizeProfileFullName = (value) =>
    normalizeText(value).replace(/\s+/gu, " ").trim();

export const normalizeProfileOrganization = (value) => normalizeText(value);

export const normalizeProfileBio = (value) => normalizeText(value);

export const normalizePakistaniPhone = (value) => {
    const raw = String(value ?? "").trim();

    if (!raw) {
        return "";
    }

    const compact = raw.replace(/[\s-]+/gu, "");
    let local = "";

    if (/^03\d{9}$/.test(compact)) {
        local = compact;
    } else if (/^\+923\d{9}$/.test(compact)) {
        local = `0${compact.slice(3)}`;
    } else if (/^00923\d{9}$/.test(compact)) {
        local = `0${compact.slice(4)}`;
    } else {
        return null;
    }

    const subscriber = local.slice(2);

    return /^(\d)\1+$/.test(local) || /^(\d)\1{8}$/.test(subscriber)
        ? null
        : local;
};

const isSingleRepeatedProfileValue = (value) => {
    const letters = (String(value || "").match(/\p{L}/gu) || []).map((letter) =>
        letter.toLowerCase()
    );

    return letters.length > 0 && letters.every((letter) => letter === letters[0]);
};

export const validateProfileFullName = (value) => {
    const name = normalizeProfileFullName(value);

    if (!name) {
        return "Full name is required.";
    }

    if (
        name.length < 2 ||
        name.length > 60 ||
        !/^[\p{L}][\p{L}\p{M}'\-. ]*[\p{L}]$/u.test(name) ||
        !/\p{L}/u.test(name)
    ) {
        return PROFILE_NAME_MESSAGE;
    }

    if (isSingleRepeatedProfileValue(name)) {
        return PROFILE_NAME_REPEATED_MESSAGE;
    }

    return "";
};

export const validateProfilePhone = (value) => {
    if (!String(value ?? "").trim()) {
        return "";
    }

    return normalizePakistaniPhone(value) ? "" : PROFILE_PHONE_MESSAGE;
};

export const validateProfileOrganization = (value) => {
    const organization = normalizeProfileOrganization(value);

    if (!organization) {
        return "";
    }

    if (
        organization.length > 80 ||
        !/^[\p{L}\p{M}\p{N} &.,'’()\-]+$/u.test(organization) ||
        (organization.match(/\p{L}/gu) || []).length < 2
    ) {
        return PROFILE_ORGANIZATION_MESSAGE;
    }

    return "";
};

export const validateProfileAvatarUrl = (value) => {
    const avatar = String(value ?? "").trim();

    if (!avatar) {
        return "";
    }

    if (avatar.length > 500 || /\s/u.test(avatar)) {
        return PROFILE_AVATAR_URL_MESSAGE;
    }

    try {
        const parsed = new URL(avatar);

        if (
            !["http:", "https:"].includes(parsed.protocol) ||
            !parsed.hostname
        ) {
            return PROFILE_AVATAR_URL_MESSAGE;
        }
    } catch {
        return PROFILE_AVATAR_URL_MESSAGE;
    }

    return "";
};

export const validateProfileBio = (value) => {
    const bio = normalizeProfileBio(value);

    if (!bio) {
        return "";
    }

    if (bio.length > 300) {
        return "Bio cannot exceed 300 characters.";
    }

    if (bio.length < 10 || !/\p{L}/u.test(bio)) {
        return PROFILE_BIO_MESSAGE;
    }

    if (isSingleRepeatedProfileValue(bio) || isSingleRepeatedWord(bio)) {
        return PROFILE_BIO_REPEATED_MESSAGE;
    }

    return "";
};

export const validateProfile = (values = {}, { hasAvatarFile = false } = {}) => {
    const errors = {};
    const checks = {
        fullName: validateProfileFullName(values.fullName),
        phone: validateProfilePhone(values.phone),
        organization: validateProfileOrganization(values.organization),
        avatar: hasAvatarFile ? "" : validateProfileAvatarUrl(values.avatar),
        bio: validateProfileBio(values.bio)
    };

    Object.entries(checks).forEach(([field, message]) => {
        if (message) {
            errors[field] = message;
        }
    });

    return errors;
};

export const validateRegistration = (values) => {
    const errors = {};
    const checks = {
        fullName: validateFullName(values.fullName),
        email: validateEmail(values.email),
        password: validatePassword(values.password, {
            email: values.email,
            fullName: values.fullName
        }),
        confirmPassword: validateConfirmPassword(values.confirmPassword, values.password),
        role: validateRole(values.role),
        privacyPolicyAccepted: validateConsent(
            values.privacyPolicyAccepted,
            "privacyPolicyAccepted"
        ),
        termsAccepted: validateConsent(values.termsAccepted, "termsAccepted"),
        marketingConsent:
            typeof values.marketingConsent === "boolean"
                ? []
                : ["Marketing consent must be a boolean."]
    };

    Object.entries(checks).forEach(([field, messages]) => {
        if (messages.length) {
            errors[field] = messages;
        }
    });

    return errors;
};

/* ---------- Expo validation ---------- */

export const EXPO_CATEGORIES = ["Technology"];
const EXPO_TITLE_MIN = 5;
const EXPO_TITLE_MAX = 100;
const EXPO_DESCRIPTION_MIN = 30;
const EXPO_DESCRIPTION_MAX = 2000;
const EXPO_CITY_MIN = 2;
const EXPO_CITY_MAX = 50;
const EXPO_VENUE_MIN = 3;
const EXPO_VENUE_MAX = 120;
const EXPO_BANNER_MAX = 500;
const EXPO_DATE_TOLERANCE_MS = 5 * 60 * 1000;
const EXPO_MAX_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const EXPO_TITLE_ALLOWED = /^[\p{L}\p{N}\s&.,:()#'()+#\-+]*$/u;

const expoDateValue = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

const isFutureExpoDateValue = (value) => {
    const date = expoDateValue(value);
    return Boolean(date) && date.getTime() > Date.now() + EXPO_DATE_TOLERANCE_MS;
};

export const validateExpoStartDate = (value) => {
    const startDate = expoDateValue(value);
    if (!startDate) return "Start date must be a valid date.";
    if (!isFutureExpoDateValue(startDate)) {
        return "Start date must be in the future.";
    }
    return "";
};

export const validateExpoEndDate = (startDate, endDate) => {
    const start = expoDateValue(startDate);
    const end = expoDateValue(endDate);

    if (!start || !end) return "End date must be a valid date.";
    if (end.getTime() <= start.getTime()) {
        return "Expo end date must be after start date.";
    }
    if (end.getTime() - start.getTime() > EXPO_MAX_DURATION_MS) {
        return "Expo duration cannot exceed 30 days.";
    }
    return "";
};

export const validateExpoRegistrationDeadline = (value) => {
    const deadline = expoDateValue(value);
    if (!deadline) return "Registration deadline must be a valid date.";
    if (!isFutureExpoDateValue(deadline)) {
        return "Registration deadline must be in the future.";
    }
    return "";
};

export const validateExpoTitle = (value) => {
    const title = normalizeText(value).replace(/\s+/g, " ").trim();

    if (!title) {
        return "Expo title is required.";
    }

    if (
        title.length < EXPO_TITLE_MIN ||
        title.length > EXPO_TITLE_MAX ||
        !EXPO_TITLE_ALLOWED.test(title) ||
        (title.match(/\p{L}/gu) || []).length < 3
    ) {
        return "Expo title must be 5-100 characters and contain at least 3 letters.";
    }

    const letters = Array.from(title.match(/\p{L}/gu) || []).map((letter) =>
        letter.toLowerCase()
    );
    const firstLetter = letters[0];

    if (letters.every((letter) => letter === firstLetter)) {
        return "Expo title cannot be a single repeated character.";
    }

    return "";
};

export const validateExpoDescription = (value) => {
    const description = normalizeText(value);

    if (
        description.length < EXPO_DESCRIPTION_MIN ||
        description.length > EXPO_DESCRIPTION_MAX ||
        (description.match(/\p{L}/gu) || []).length < 20
    ) {
        return "Expo description must be 30-2000 characters and contain at least 20 letters.";
    }

    const words = description
        .split(/\s+/u)
        .filter((word) => /\p{L}/u.test(word));

    if (words.length < 5) {
        return "Expo description must contain at least 5 words.";
    }

    const normalizedWords = words.map((word) =>
        word.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")
    );
    const firstWord = normalizedWords[0];

    if (normalizedWords.every((word) => word === firstWord)) {
        return "Expo description cannot be a single repeated word.";
    }

    return "";
};

export const validateExpoCategory = (value) =>
    EXPO_CATEGORIES.includes(normalizeText(value)) ? "" : "Please choose a valid Expo category.";

export const validateExpoCity = (value) => {
    const city = normalizeText(value);

    if (
        city.length < EXPO_CITY_MIN ||
        city.length > EXPO_CITY_MAX ||
        !/^[\p{L}\s.\-']+$/u.test(city) ||
        (city.match(/\p{L}/gu) || []).length < 2
    ) {
        return "City must be 2-50 characters and contain only letters, spaces, hyphens, periods or apostrophes.";
    }

    return "";
};

export const validateExpoVenue = (value) => {
    const venue = normalizeText(value);

    if (
        venue.length < EXPO_VENUE_MIN ||
        venue.length > EXPO_VENUE_MAX ||
        !/^[\p{L}\p{N}\s,&'().#\-/+]*$/u.test(venue) ||
        (venue.match(/\p{L}/gu) || []).length < 3
    ) {
        return "Venue must be 3-120 characters and contain at least 3 letters.";
    }

    return "";
};

export const validateExpoBannerUrl = (value) => {
    const banner = String(value ?? "").trim();

    if (!banner) {
        return "";
    }

    if (banner.length > EXPO_BANNER_MAX || /\s/u.test(banner)) {
        return "Banner image URL must be a valid http or https image URL of 500 characters or fewer.";
    }

    try {
        const parsed = new URL(banner);
        if (
            !["http:", "https:"].includes(parsed.protocol) ||
            !parsed.hostname
        ) {
            return "Banner image URL must be a valid http or https image URL.";
        }
    } catch {
        return "Banner image URL must be a valid http or https image URL.";
    }

    return "";
};

export const validateExpo = (values = {}, { existingStartDate } = {}) => {
    const errors = {};
    const title = validateExpoTitle(values.title);
    if (title) errors.title = title;

    const description = validateExpoDescription(values.description);
    if (description) errors.description = description;

    const category = validateExpoCategory(values.category);
    if (category) errors.category = category;

    const city = validateExpoCity(values.city);
    if (city) errors.city = city;

    const venue = validateExpoVenue(values.venue);
    if (venue) errors.venue = venue;

    const startDate = expoDateValue(values.startDate);
    const endDate = expoDateValue(values.endDate);
    const registrationDeadline = expoDateValue(values.registrationDeadline);
    const existingStartDateValue = existingStartDate ? expoDateValue(existingStartDate) : null;
    const startUnchanged =
        Boolean(existingStartDateValue && startDate && startDate.getTime() === existingStartDateValue.getTime());
    const startAlreadyStarted = Boolean(existingStartDateValue && existingStartDateValue.getTime() <= Date.now());
    const effectiveStartDate = startUnchanged && startAlreadyStarted ? existingStartDateValue : startDate;

    if (!startDate) {
        errors.startDate = "Start date must be a valid date.";
    } else if (!startUnchanged || !startAlreadyStarted) {
        const startMessage = validateExpoStartDate?.(values.startDate);
        if (startMessage) errors.startDate = startMessage;
    }

    if (!endDate) {
        errors.endDate = "End date must be a valid date.";
    } else if (!effectiveStartDate) {
        errors.endDate = "Expo end date must be after start date.";
    } else if (endDate.getTime() <= effectiveStartDate.getTime()) {
        errors.endDate = "Expo end date must be after start date.";
    } else if (endDate.getTime() - effectiveStartDate.getTime() > EXPO_MAX_DURATION_MS) {
        errors.endDate = "Expo duration cannot exceed 30 days.";
    }

    if (!registrationDeadline) {
        errors.registrationDeadline = "Registration deadline must be a valid date.";
    } else if (!effectiveStartDate) {
        errors.registrationDeadline = "Registration deadline must be before or equal to the start date.";
    } else if (registrationDeadline.getTime() > effectiveStartDate.getTime()) {
        errors.registrationDeadline = "Registration deadline must be before or equal to the start date.";
    } else if (!startUnchanged || !startAlreadyStarted) {
        const deadlineMessage = validateExpoRegistrationDeadline?.(values.registrationDeadline);
        if (deadlineMessage) errors.registrationDeadline = deadlineMessage;
    }

    const bannerImage = String(values.bannerImage ?? "").trim();
    const bannerMessage = validateExpoBannerUrl(bannerImage);
    if (bannerMessage) errors.bannerImage = bannerMessage;

    return errors;
};

/* ---------- Retry-After header parsing ---------- */

export const getRetryAfterSeconds = (headers) => {
    if (!headers) {
        return null;
    }

    const raw =
        (typeof headers.get === "function" ? headers.get("retry-after") : null) ??
        headers["retry-after"] ??
        headers["Retry-After"];

    if (raw === undefined || raw === null || raw === "") {
        return null;
    }

    const numeric = Number(raw);
    if (Number.isFinite(numeric) && numeric >= 0) {
        return Math.ceil(numeric);
    }

    const date = Date.parse(raw);
    if (!Number.isNaN(date)) {
        return Math.max(0, Math.ceil((date - Date.now()) / 1000));
    }

    return null;
};
