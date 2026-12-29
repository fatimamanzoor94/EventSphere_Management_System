const COOKIE_NAME = "eventsphere_token";

const isProduction = () => process.env.NODE_ENV === "production";

const parseDurationMs = (value) => {
    if (typeof value === "number" && Number.isFinite(value)) {
        return value;
    }
    if (typeof value !== "string") {
        return 7 * 24 * 60 * 60 * 1000;
    }
    const trimmed = value.trim();
    const match = trimmed.match(/^(\d+)\s*([smhd])?$/i);
    if (!match) {
        // jwt-style like "7d" already handled; fallback 7 days
        return 7 * 24 * 60 * 60 * 1000;
    }
    const amount = Number(match[1]);
    const unit = (match[2] || "ms").toLowerCase();
    const multipliers = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000, ms: 1 };
    return amount * (multipliers[unit] || 1000);
};

const getCookieMaxAgeMs = () => parseDurationMs(process.env.JWT_EXPIRES_IN || "7d");

const getCookieOptions = () => ({
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: getCookieMaxAgeMs()
});

const getClearCookieOptions = () => {
    const { maxAge, ...rest } = getCookieOptions();
    return rest;
};

const setAuthCookie = (res, token) => {
    res.cookie(COOKIE_NAME, token, getCookieOptions());
};

const clearAuthCookie = (res) => {
    res.clearCookie(COOKIE_NAME, getClearCookieOptions());
};

module.exports = {
    COOKIE_NAME,
    getCookieOptions,
    getClearCookieOptions,
    setAuthCookie,
    clearAuthCookie
};
