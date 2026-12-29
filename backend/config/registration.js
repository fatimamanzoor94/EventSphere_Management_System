// ============================================
// REGISTRATION CONFIGURATION
// ============================================

// Kept intentionally small; normal providers are never listed here.
const defaultDisposableDomains = [
    "10minutemail.com",
    "dispostable.com",
    "guerrillamail.com",
    "mailinator.com",
    "shrugger.com",
    "tempmail.com",
    "throwawaymail.com",
    "trashmail.com"
];

const configuredDomains = String(process.env.DISPOSABLE_EMAIL_DOMAINS || "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean);

// Exact typo domains that must be rejected during registration. Each maps to
// the most likely intended provider domain.
const typoEmailDomainMap = {
    "gmail.co": "gmail.com",
    "gmail.con": "gmail.com",
    "gmail.cm": "gmail.com",
    "gmail.om": "gmail.com",
    "gmial.com": "gmail.com",
    "gmai.com": "gmail.com",
    "gamil.com": "gmail.com",
    "gmal.com": "gmail.com",
    "gmaill.com": "gmail.com",
    "yaho.com": "yahoo.com",
    "yahooo.com": "yahoo.com",
    "hotmial.com": "hotmail.com",
    "hotmal.com": "hotmail.com",
    "outlok.com": "outlook.com"
};

// Optional operational cleanup: remove unverified accounts created more than
// seven days ago with a scheduled job (emailVerificationExpires is 24 hours).

module.exports = {
    policyVersion: process.env.POLICY_VERSION || "1.0",
    disposableEmailDomains: configuredDomains.length
        ? configuredDomains
        : defaultDisposableDomains,
    typoEmailDomains: new Set(Object.keys(typoEmailDomainMap)),
    typoEmailDomainMap,
    typoEmailDomainMessage: (domain) =>
        `This email domain looks like a typo. Did you mean ${typoEmailDomainMap[domain] || "gmail.com"}?`
};
