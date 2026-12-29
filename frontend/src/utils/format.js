const PK_DATE_OPTIONS = {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "short",
    day: "numeric"
};

export const formatDate = (value, options = {}) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-PK", {
        ...PK_DATE_OPTIONS,
        ...options
    });
};

export const formatDateTime = (value) =>
    formatDate(value, {
        hour: "2-digit",
        minute: "2-digit"
    });

export const formatTime = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleTimeString("en-PK", {
        timeZone: "Asia/Karachi",
        hour: "2-digit",
        minute: "2-digit"
    });
};

/* Booth prices and revenue are stored in PKR. */
export const formatCurrency = (value) =>
    new Intl.NumberFormat("en-PK", {
        style: "currency",
        currency: "PKR",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);

export const truncate = (text, length = 120) => {
    if (!text) return "";
    return text.length > length ? `${text.slice(0, length)}…` : text;
};

export const initials = (name = "") => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "ES";
    return `${parts[0][0] || ""}${parts[1]?.[0] || ""}`.toUpperCase();
};

export const pluralize = (count, singular, plural) =>
    `${count} ${count === 1 ? singular : plural || `${singular}s`}`;

export const toDateInput = (value) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

export const toLocalInput = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const offset = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};
