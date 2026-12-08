const { body, validationResult } = require("express-validator");
const validator = require("validator");
const dns = require("node:dns").promises;

const {
    disposableEmailDomains,
    typoEmailDomains,
    typoEmailDomainMap,
    typoEmailDomainMessage
} = require("../config/registration");
const { removeLocalAvatar } = require("../utils/upload");

// ============================================
// REGISTRATION VALIDATION
// ============================================

const MAX_BODY_BYTES = 10 * 1024;
const PUBLIC_ROLES = ["Organizer", "Exhibitor", "Attendee"];
const NAME_MESSAGE =
    "Full name must be 2-60 characters and contain only letters, spaces, apostrophes, hyphens or periods.";
const ROLE_MESSAGE =
    "Please select a valid role: Organizer, Exhibitor or Attendee.";

const PROFILE_NAME_REPEATED_MESSAGE =
    "Full name cannot be a single repeated character.";
const PROFILE_PHONE_MESSAGE =
    "Enter a valid Pakistani phone number (03XXXXXXXXX, +923XXXXXXXXX or 00923XXXXXXXXX).";
const PROFILE_ORGANIZATION_MESSAGE =
    "Organization must be 80 characters or fewer and contain at least 2 letters.";
const PROFILE_AVATAR_URL_MESSAGE =
    "Enter a valid http or https image URL without spaces.";
const PROFILE_BIO_MESSAGE =
    "Bio must be 10-300 characters and contain letters, not only numbers or symbols.";
const PROFILE_BIO_REPEATED_MESSAGE =
    "Bio cannot be a single repeated character or word.";

const ALLOWED_FIELDS = [
    "fullName",
    "email",
    "password",
    "confirmPassword",
    "role",
    "privacyPolicyAccepted",
    "termsAccepted",
    "marketingConsent"
];
const PROFILE_FIELDS = ["fullName", "phone", "organization", "bio", "avatar"];

const TEXT_FIELDS = ["fullName", "email", "role"];

// Case-insensitive, exact-match list. Passwords only need to avoid being one
// of these common choices; no external breach API is called.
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

const disposableDomains = new Set(disposableEmailDomains);

const MX_CACHE_TTL_MS = 60 * 60 * 1000;
const MX_LOOKUP_TIMEOUT_MS = 3 * 1000;
const mxCache = new Map();

const withTimeout = (promise, ms) =>
    Promise.race([
        promise,
        new Promise((_, reject) => {
            const timer = setTimeout(() => reject(Object.assign(new Error("DNS timeout"), {
                code: "ETIMEDOUT"
            })), ms);
            timer.unref?.();
        })
    ]);

const hasMxRecords = async (domain) => {
    const cached = mxCache.get(domain);

    if (cached && cached.expires > Date.now()) {
        return cached.valid;
    }

    try {
        const records = await withTimeout(dns.resolveMx(domain), MX_LOOKUP_TIMEOUT_MS);
        const valid = Array.isArray(records) && records.length > 0;
        mxCache.set(domain, { valid, expires: Date.now() + MX_CACHE_TTL_MS });
        return valid;
    } catch (error) {
        mxCache.set(domain, {
            valid: false,
            expires: Date.now() + MX_CACHE_TTL_MS
        });

        if (error?.code === "ENOTFOUND" || error?.code === "ENODATA" || error?.code === "ENODOMAIN") {
            return false;
        }

        // DNS is an availability check, not an authority on inbox existence.
        // Network failures and timeouts must not block registration.
        console.warn(`MX lookup failed open for ${domain}: ${error?.code || error?.message}`);
        return true;
    }
};

const isPlainObject = (value) =>
    value !== null && typeof value === "object" && !Array.isArray(value);

const stripHtml = (value) =>
    validator
        .unescape(value.normalize("NFC"))
        .replace(/<[^>]*>/g, "")
        .replace(/\s+/g, " ")
        .trim();

const validateBodyObject = (value, { req }) => {
    if (!req.is("application/json")) {
        throw new Error("Request body must be JSON.");
    }

    if (!isPlainObject(value) || Object.keys(value).length === 0) {
        throw new Error("Request body must be a non-empty JSON object.");
    }

    const declaredLength = Number(req.headers["content-length"]);

    if (
        Number.isFinite(declaredLength) &&
        declaredLength > MAX_BODY_BYTES
    ) {
        throw new Error("Request body is too large. Maximum size is 10kb.");
    }

    const actualLength = Buffer.byteLength(JSON.stringify(value), "utf8");

    if (actualLength > MAX_BODY_BYTES) {
        throw new Error("Request body is too large. Maximum size is 10kb.");
    }

    return true;
};

// Silently drop everything outside the existing registration form payload.
// Extra keys such as isAdmin, status, isVerified or _id never reach the model.
const whitelistRegistrationFields = (req, res, next) => {
    if (isPlainObject(req.body)) {
        const cleanBody = {};

        for (const field of ALLOWED_FIELDS) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                cleanBody[field] = req.body[field];
            }
        }

        req.body = cleanBody;
    }

    next();
};

// Text fields receive plain-text normalization. Passwords are deliberately
// excluded so special characters are never altered before hashing.
const normalizeRegistrationText = (req, res, next) => {
    if (isPlainObject(req.body)) {
        for (const field of TEXT_FIELDS) {
            if (typeof req.body[field] === "string") {
                req.body[field] = stripHtml(req.body[field]);
                if (field === "email") {
                    req.body[field] = req.body[field].toLowerCase();
                }
            }
        }
    }

    next();
};

const whitelistProfileFields = (req, res, next) => {
    if (isPlainObject(req.body)) {
        const cleanBody = {};

        for (const field of PROFILE_FIELDS) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                cleanBody[field] = req.body[field];
            }
        }

        req.body = cleanBody;
    }

    next();
};

const normalizeProfileFields = (req, res, next) => {
    if (isPlainObject(req.body)) {
        for (const field of PROFILE_FIELDS) {
            if (typeof req.body[field] === "string") {
                req.body[field] = stripHtml(req.body[field]);
            }
        }

        if (typeof req.body.fullName === "string") {
            req.body.fullName = req.body.fullName
                .normalize("NFC")
                .replace(/\s+/gu, " ")
                .trim();
        }
    }

    next();
};

const profileLetterCount = (value) => (String(value || "").match(/\p{L}/gu) || []).length;

const normalizePakistaniPhone = (value) => {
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

const profileWordTokens = (value) =>
    String(value || "")
        .split(/\s+/u)
        .filter((word) => /\p{L}/u.test(word));

const normalizeProfileWord = (value) =>
    String(value || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

const isSingleRepeatedProfileWord = (value) => {
    const words = profileWordTokens(value);

    if (words.length < 2) {
        return false;
    }

    const first = normalizeProfileWord(words[0]);

    return Boolean(first) && words.every((word) => normalizeProfileWord(word) === first);
};

const hasValidProfileAvatarUrl = (value) => {
    const avatar = String(value ?? "").trim();

    if (!avatar || avatar.length > 500 || /\s/u.test(avatar)) {
        return false;
    }

    try {
        const parsed = new URL(avatar);
        return ["http:", "https:"].includes(parsed.protocol) && Boolean(parsed.hostname);
    } catch {
        return false;
    }
};

const passwordParts = (req) => {
    const parts = [];
    const email = req.body?.email;
    const fullName = req.body?.fullName;

    if (typeof email === "string" && email.includes("@")) {
        const localPart = email.split("@")[0].toLowerCase();
        if (localPart.length >= 3) {
            parts.push(localPart);
        }

        for (const piece of localPart.split(/[^\p{L}\p{M}\d]+/u)) {
            if (piece.length >= 3) {
                parts.push(piece);
            }
        }
    }

    if (typeof fullName === "string") {
        const normalizedName = fullName.toLowerCase();
        if (normalizedName.length >= 3) {
            parts.push(normalizedName);
        }

        for (const piece of normalizedName.split(/[^\p{L}\p{M}]+/u)) {
            if (piece.length >= 3) {
                parts.push(piece);
            }
        }
    }

    return [...new Set(parts)];
};

const hasSimpleSequence = (value) => {
    const lower = value.toLowerCase();

    if (simpleSequences.some((sequence) => lower.includes(sequence))) {
        return true;
    }

    // Long monotonic runs only; three-character fragments such as "123" in
    // otherwise strong passwords are not treated as trivial sequences.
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

const registerValidation = [
    whitelistRegistrationFields,
    normalizeRegistrationText,

    body().custom(validateBodyObject),

    body("fullName")
        .custom((value) => {
            if (typeof value !== "string" || value.trim().length === 0) {
                throw new Error("Full name is required.");
            }
            return true;
        })
        .isString()
        .withMessage(NAME_MESSAGE)
        .isLength({ min: 2, max: 60 })
        .withMessage(NAME_MESSAGE)
        .matches(/^[\p{L}][\p{L}\p{M}'\-. ]*[\p{L}]$/u)
        .withMessage(NAME_MESSAGE)
        .custom((value) => {
            if (/([\p{L}\p{M}'\-. ])\1{2,}/u.test(value)) {
                throw new Error(NAME_MESSAGE);
            }
            return true;
        }),

    body("email")
        .custom((value) => {
            if (typeof value !== "string" || value.trim().length === 0) {
                throw new Error("Email address is required.");
            }
            return true;
        })
        .isString()
        .withMessage("Please enter a valid email address.")
        .isLength({ max: 254 })
        .withMessage("Email address must not exceed 254 characters.")
        .custom((value) => {
            if (typeof value !== "string") {
                return true;
            }

            if (!validator.isEmail(value, {
                allow_ip_domain: false,
                allow_utf8_local_part: false,
                require_tld: true,
                blacklisted_chars: "<>\"(),;:\\[]"
            })) {
                throw new Error("Please enter a valid email address.");
            }

            return true;
        })
        .custom((value) => {
            if (typeof value !== "string") {
                return true;
            }

            const pieces = value.split("@");
            const localPart = pieces[0] || "";
            const domain = pieces[1] || "";
            const tld = domain.split(".").pop() || "";

            if (
                pieces.length !== 2 ||
                localPart.length > 64 ||
                localPart.startsWith(".") ||
                localPart.endsWith(".") ||
                value.includes("..") ||
                !/^[a-z]{2,}$/.test(tld)
            ) {
                throw new Error("Please enter a valid email address.");
            }

            return true;
        })
        .custom((value) => {
            if (typeof value !== "string") {
                return true;
            }

            const domain = (value.split("@")[1] || "").toLowerCase();

            if (disposableDomains.has(domain)) {
                throw new Error("Disposable email addresses are not allowed.");
            }

            if (typoEmailDomains.has(domain)) {
                throw new Error(typoEmailDomainMessage(domain));
            }

            return true;
        })
        .custom(async (value) => {
            if (typeof value !== "string" || process.env.NODE_ENV === "test") {
                return true;
            }

            const domain = (value.split("@")[1] || "").toLowerCase();

            if (!domain || !(await hasMxRecords(domain))) {
                throw new Error(
                    "This email domain cannot receive emails. Please use a valid email address."
                );
            }

            return true;
        }),

    body("password")
        .custom((value) => {
            if (typeof value !== "string" || value.length === 0) {
                throw new Error("Password is required.");
            }
            return true;
        })
        .isString()
        .withMessage("Password must be a string.")
        .isLength({ min: 8, max: 64 })
        .withMessage("Password must be 8-64 characters long.")
        .custom((value) => {
            if (typeof value === "string" && Buffer.byteLength(value, "utf8") > 72) {
                throw new Error("Password must not exceed 72 bytes.");
            }
            return true;
        })
        .custom((value) => {
            if (typeof value === "string" && !/[A-Z]/.test(value)) {
                throw new Error("Password must include at least one uppercase letter.");
            }
            return true;
        })
        .custom((value) => {
            if (typeof value === "string" && !/[a-z]/.test(value)) {
                throw new Error("Password must include at least one lowercase letter.");
            }
            return true;
        })
        .custom((value) => {
            if (typeof value === "string" && !/\d/.test(value)) {
                throw new Error("Password must include at least one digit.");
            }
            return true;
        })
        .custom((value) => {
            if (
                typeof value === "string" &&
                !/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(value)
            ) {
                throw new Error("Password must include at least one special character.");
            }
            return true;
        })
        .custom((value) => {
            if (typeof value === "string" && /\s/.test(value)) {
                throw new Error("Password must not contain whitespace.");
            }
            return true;
        })
        .custom((value) => {
            if (
                typeof value === "string" &&
                commonPasswords.has(value.toLowerCase())
            ) {
                throw new Error("Please choose a stronger password; it is too common.");
            }
            return true;
        })
        .custom((value, { req }) => {
            if (typeof value !== "string") {
                return true;
            }

            const lower = value.toLowerCase();

            if (passwordParts(req).some((part) => lower.includes(part))) {
                throw new Error("Password must not contain your email name or full name.");
            }

            return true;
        })
        .custom((value) => {
            if (typeof value !== "string") {
                return true;
            }

            if (/^(.)\1+$/.test(value) || hasSimpleSequence(value)) {
                throw new Error("Password must not be a repeated or sequential pattern.");
            }

            return true;
        }),

    // The current frontend validates this locally and omits it from the
    // payload. When a client does send it, it must be an exact match.
    body("confirmPassword")
        .if((value, { req }) =>
            Boolean(req.body) && req.body.confirmPassword !== undefined
        )
        .isString()
        .withMessage("Please confirm your password.")
        .custom((value, { req }) => value === req.body.password)
        .withMessage("Passwords do not match."),

    body("role")
        .custom((value) => {
            if (typeof value !== "string" || value.trim().length === 0) {
                throw new Error(ROLE_MESSAGE);
            }
            return true;
        })
        .isString()
        .withMessage(ROLE_MESSAGE)
        .customSanitizer((value) =>
            typeof value === "string" ? value.normalize("NFC").trim() : value
        )
        .customSanitizer((value) => {
            if (typeof value !== "string") {
                return value;
            }

            return (
                PUBLIC_ROLES.find(
                    (role) => role.toLowerCase() === value.toLowerCase()
                ) || value
            );
        })
        .isIn(PUBLIC_ROLES)
        .withMessage(ROLE_MESSAGE),

    body("privacyPolicyAccepted")
        .custom((value) => {
            if (value !== true) {
                throw new Error("You must accept the privacy policy.");
            }
            return true;
        }),

    body("termsAccepted")
        .custom((value) => {
            if (value !== true) {
                throw new Error("You must accept the terms of service.");
            }
            return true;
        }),

    body("marketingConsent")
        .if((value, { req }) =>
            Boolean(req.body) && req.body.marketingConsent !== undefined
        )
        .custom((value) => typeof value === "boolean")
        .withMessage("Marketing consent must be a boolean.")
];

const discardRejectedProfileAvatar = (req, res, next) => {
    if (req.file?.filename && !validationResult(req).isEmpty()) {
        removeLocalAvatar(`/uploads/avatars/${req.file.filename}`, req);
        req.file = undefined;
    }

    next();
};

const updateProfileValidation = [
    whitelistProfileFields,
    normalizeProfileFields,

    body("fullName")
        .custom((value) => typeof value === "string" && value.length > 0)
        .withMessage("Full name is required.")
        .bail()
        .isLength({ min: 2, max: 60 })
        .withMessage(NAME_MESSAGE)
        .bail()
        .matches(/^[\p{L}][\p{L}\p{M}'\-. ]*[\p{L}]$/u)
        .withMessage(NAME_MESSAGE)
        .bail()
        .custom((value) => !isSingleRepeatedProfileValue(value))
        .withMessage(PROFILE_NAME_REPEATED_MESSAGE),

    body("phone")
        .if((value) => value !== undefined)
        .customSanitizer((value) =>
            typeof value === "string" ? value.replace(/[\s-]+/gu, "") : value
        )
        .custom(
            (value) =>
                value === "" ||
                (typeof value === "string" && normalizePakistaniPhone(value) !== null)
        )
        .withMessage(PROFILE_PHONE_MESSAGE)
        .bail()
        .customSanitizer((value) =>
            value === "" ? "" : normalizePakistaniPhone(value) || ""
        ),

    body("organization")
        .if((value) => value !== undefined)
        .custom(
            (value) =>
                value === "" ||
                (typeof value === "string" &&
                    value.length <= 80 &&
                    /^[\p{L}\p{M}\p{N} &.,'’()\-]+$/u.test(value) &&
                    profileLetterCount(value) >= 2)
        )
        .withMessage(PROFILE_ORGANIZATION_MESSAGE),

    body("avatar")
        .if((value, { req }) => !req.file && value !== undefined)
        .custom((value) => value === "" || hasValidProfileAvatarUrl(value))
        .withMessage(PROFILE_AVATAR_URL_MESSAGE),

    body("bio")
        .if((value) => value !== undefined)
        .custom((value) => value === "" || typeof value === "string")
        .withMessage(PROFILE_BIO_MESSAGE)
        .bail()
        .custom((value) => value === "" || value.length <= 300)
        .withMessage("Bio cannot exceed 300 characters.")
        .bail()
        .custom((value) => value === "" || value.length >= 10)
        .withMessage(PROFILE_BIO_MESSAGE)
        .bail()
        .custom((value) => value === "" || profileLetterCount(value) > 0)
        .withMessage(PROFILE_BIO_MESSAGE)
        .custom(
            (value) =>
                value === "" ||
                (!isSingleRepeatedProfileValue(value) &&
                    !isSingleRepeatedProfileWord(value))
        )
        .withMessage(PROFILE_BIO_REPEATED_MESSAGE),

    discardRejectedProfileAvatar
];

module.exports = {
    registerValidation,
    updateProfileValidation,
    MAX_BODY_BYTES
};
