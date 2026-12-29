import { formatDate } from "../../../../utils/format";

/* ============================================================
   Activity log helpers: URL state, action metadata, CSV-safe
   display helpers and readable metadata sanitisation.
   ============================================================ */

export const ACTIVITY_LIMITS = [10, 20, 50, 100];
export const ACTIVITY_DEFAULT_LIMIT = 20;
const ACTIVITY_MAX_PAGE = 1000000;

const ACTION_PATTERN = /^[A-Z0-9_]{1,100}$/;
const ENTITY_TYPE_PATTERN = /^[A-Za-z][A-Za-z0-9]{0,49}$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/* ---------- URL <-> API query ---------- */

const isValidDateInput = (value) => {
    const match = DATE_PATTERN.exec(String(value || ""));
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
    );
};

export const readActivityQuery = (params) => {
    const actionRaw = (params.get("action") || "").trim();
    const entityTypeRaw = (params.get("entityType") || "").trim();
    const actorRaw = (params.get("actor") || "").trim().slice(0, 100);
    const fromRaw = (params.get("from") || "").trim();
    const toRaw = (params.get("to") || "").trim();
    const limitRaw = Number(params.get("limit"));
    const pageRaw = parseInt(params.get("page") || "1", 10);

    return {
        action: ACTION_PATTERN.test(actionRaw) ? actionRaw : "",
        entityType: ENTITY_TYPE_PATTERN.test(entityTypeRaw) ? entityTypeRaw : "",
        actor: actorRaw,
        from: isValidDateInput(fromRaw) ? fromRaw : "",
        to: isValidDateInput(toRaw) ? toRaw : "",
        limit: ACTIVITY_LIMITS.includes(limitRaw) ? limitRaw : ACTIVITY_DEFAULT_LIMIT,
        page: Number.isFinite(pageRaw) && pageRaw > 0 ? Math.min(pageRaw, ACTIVITY_MAX_PAGE) : 1
    };
};

export const buildActivitySearchParams = (query) => {
    const params = new URLSearchParams();
    params.set("tab", "activity");
    if (query.action) params.set("action", query.action);
    if (query.entityType) params.set("entityType", query.entityType);
    if (query.actor) params.set("actor", query.actor);
    if (query.from) params.set("from", query.from);
    if (query.to) params.set("to", query.to);
    if (query.limit !== ACTIVITY_DEFAULT_LIMIT) params.set("limit", String(query.limit));
    if (query.page > 1) params.set("page", String(query.page));
    return params;
};

export const buildActivityApiParams = (query) => {
    const params = new URLSearchParams();
    params.set("page", String(query.page));
    params.set("limit", String(query.limit));
    if (query.action) params.set("action", query.action);
    if (query.entityType) params.set("entityType", query.entityType);
    if (query.actor) params.set("actor", query.actor);
    if (query.from) params.set("from", query.from);
    if (query.to) params.set("to", query.to);
    return params;
};

export const buildActivityExportParams = (query) => {
    const params = new URLSearchParams();
    if (query.action) params.set("action", query.action);
    if (query.entityType) params.set("entityType", query.entityType);
    if (query.actor) params.set("actor", query.actor);
    if (query.from) params.set("from", query.from);
    if (query.to) params.set("to", query.to);
    return params;
};

export const formatDateOnly = (value) =>
    value ? formatDate(`${value}T00:00:00+05:00`) : "";

/* ---------- Action labels & category badges ---------- */

export const ACTION_CATEGORIES = {
    account: {
        label: "Account",
        badge: "bg-violet/10 text-royal",
        dot: "bg-violet"
    },
    users: {
        label: "User admin",
        badge: "bg-blue-100 text-deep-blue",
        dot: "bg-blue-500"
    },
    expos: {
        label: "Expos",
        badge: "bg-warning/15 text-royal",
        dot: "bg-warning"
    },
    venue: {
        label: "Venue",
        badge: "bg-success/10 text-royal",
        dot: "bg-success"
    },
    review: {
        label: "Review",
        badge: "bg-pink/15 text-royal",
        dot: "bg-pink"
    },
    exhibitors: {
        label: "Exhibitor",
        badge: "bg-primary/10 text-royal",
        dot: "bg-primary"
    },
    sessions: {
        label: "Sessions",
        badge: "bg-cyan-500/10 text-deep-blue",
        dot: "bg-cyan-500"
    },
    other: {
        label: "Other",
        badge: "bg-bg-soft text-heading",
        dot: "bg-muted"
    }
};

export const ACTION_META = {
    ACCOUNT_REQUEST: { label: "Account request", category: "account" },
    APPLICATION_REVIEWED: { label: "Application reviewed", category: "review" },
    BOOTH_BULK_CREATED: { label: "Booths created in bulk", category: "venue" },
    BOOTH_CREATED: { label: "Booth created", category: "venue" },
    BOOTH_DELETED: { label: "Booth deleted", category: "venue" },
    BOOTH_UPDATED: { label: "Booth updated", category: "venue" },
    EMAIL_VERIFIED: { label: "Email verified", category: "account" },
    EXHIBITOR_PROFILE_CREATED: { label: "Exhibitor profile created", category: "exhibitors" },
    EXHIBITOR_PROFILE_UPDATED: { label: "Exhibitor profile updated", category: "exhibitors" },
    EXPO_APPLICATION_SUBMITTED: { label: "Expo application submitted", category: "expos" },
    EXPO_REGISTERED: { label: "Expo registration created", category: "expos" },
    EXPO_REGISTRATION_CANCELLED: { label: "Expo registration cancelled", category: "expos" },
    EXPO_STATUS_UPDATED: { label: "Expo status updated", category: "expos" },
    FEEDBACK_REVIEWED: { label: "Feedback reviewed", category: "review" },
    HALL_CREATED: { label: "Hall created", category: "venue" },
    HALL_DELETED: { label: "Hall deleted", category: "venue" },
    HALL_UPDATED: { label: "Hall updated", category: "venue" },
    PROFILE_UPDATED: { label: "Profile updated", category: "account" },
    RESERVATION_REVIEWED: { label: "Reservation reviewed", category: "review" },
    SESSION_REGISTERED: { label: "Session registration created", category: "sessions" },
    SESSION_REGISTRATION_CANCELLED: { label: "Session registration cancelled", category: "sessions" },
    USER_LOGIN: { label: "User signed in", category: "account" },
    USER_LOGOUT: { label: "User signed out", category: "account" },
    USER_REGISTERED: { label: "User registered", category: "account" },
    USER_UPDATED: { label: "User updated", category: "users" }
};

const humanizeEnum = (value) => {
    const words = String(value || "")
        .trim()
        .toLowerCase()
        .split(/[_\s]+/)
        .filter(Boolean);
    if (!words.length) return "Unknown action";
    return words
        .map((word, index) =>
            index === 0 ? `${word.charAt(0).toUpperCase()}${word.slice(1)}` : word
        )
        .join(" ");
};

export const getActionMeta = (action) => {
    const raw = String(action || "");
    const known = ACTION_META[raw];
    return {
        raw,
        label: known?.label || humanizeEnum(raw),
        category: ACTION_CATEGORIES[known?.category || "other"] || ACTION_CATEGORIES.other
    };
};

const ENTITY_TYPE_LABELS = {
    Booth: "Booth",
    BoothReservation: "Booth reservation",
    ExhibitorProfile: "Exhibitor profile",
    Expo: "Expo",
    ExpoApplication: "Expo application",
    ExpoRegistration: "Expo registration",
    Feedback: "Feedback",
    Hall: "Hall",
    SessionRegistration: "Session registration",
    SupportTicket: "Support ticket",
    User: "User"
};

export const entityTypeLabel = (entityType) => {
    const raw = String(entityType || "").trim();
    if (!raw) return "";
    if (ENTITY_TYPE_LABELS[raw]) return ENTITY_TYPE_LABELS[raw];
    return raw
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .split(/\s+/)
        .map((word, index) =>
            index === 0
                ? `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`
                : word.toLowerCase()
        )
        .join(" ");
};

export const shortenId = (id) => {
    const text = String(id || "");
    if (text.length <= 14) return text;
    return `${text.slice(0, 6)}…${text.slice(-4)}`;
};

/* ---------- Pagination helpers ---------- */

export const getPageItems = (currentPage, totalPages) => {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }
    const pages = new Set([
        1,
        totalPages,
        currentPage,
        currentPage - 1,
        currentPage + 1
    ]);
    const sorted = [...pages]
        .filter((page) => page >= 1 && page <= totalPages)
        .sort((a, b) => a - b);
    const result = [];
    sorted.forEach((page, index) => {
        if (index > 0 && page - sorted[index - 1] > 1) result.push("ellipsis");
        result.push(page);
    });
    return result;
};

/* ---------- Metadata display helpers ---------- */

const SENSITIVE_KEY_PATTERN = /(password|passwd|pwd|passcode|secret|token|authorization|cookie|apikey|api_key|api-key|privatekey|private_key|private-key|credential|otp|jwt|hash|salt|signature)/i;
const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export const REDACTED_VALUE = "[redacted]";

export const isSensitiveKey = (key) => SENSITIVE_KEY_PATTERN.test(String(key || ""));

export const isPlainObject = (value) =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

export const hasMetadata = (metadata) => {
    if (!metadata || typeof metadata !== "object") return false;
    if (Array.isArray(metadata)) return metadata.length > 0;
    return Object.keys(metadata).some(
        (key) => !BLOCKED_KEYS.has(key) && metadata[key] !== undefined
    );
};

const sanitizeValue = (value, depth, seen) => {
    if (value === null || value === undefined) return value;
    if (depth > 6) return "[nested data]";
    if (typeof value === "string") {
        return value.length > 2000 ? `${value.slice(0, 2000)}…` : value;
    }
    if (typeof value === "number" || typeof value === "boolean") return value;
    if (typeof value === "bigint") return String(value);
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) {
        if (seen.has(value)) return "[circular]";
        seen.add(value);
        const items = value
            .slice(0, 50)
            .map((item) => sanitizeValue(item, depth + 1, seen));
        if (value.length > 50) items.push(`… ${value.length - 50} more`);
        seen.delete(value);
        return items;
    }
    if (typeof value === "object") {
        if (seen.has(value)) return "[circular]";
        seen.add(value);
        const output = {};
        Object.keys(value).forEach((key) => {
            if (BLOCKED_KEYS.has(key)) return;
            output[key] = isSensitiveKey(key)
                ? REDACTED_VALUE
                : sanitizeValue(value[key], depth + 1, seen);
        });
        seen.delete(value);
        return output;
    }
    return String(value);
};

/** Deep-copies metadata while redacting password/token/secret-like keys. */
export const sanitizeMetadata = (metadata) => {
    if (!metadata || typeof metadata !== "object") return {};
    const safe = sanitizeValue(metadata, 0, new WeakSet());
    if (isPlainObject(safe)) return safe;
    return { value: safe };
};

const META_LABELS = {
    targetUserId: "Target user ID",
    targetName: "Target user",
    targetEmail: "Target email",
    expoTitle: "Expo",
    expoId: "Expo ID",
    beforeStatus: "Previous status",
    afterStatus: "New status",
    before: "Before",
    after: "After",
    changed: "Changed fields",
    reason: "Reason",
    bulk: "Bulk action",
    feedbackIds: "Feedback IDs",
    status: "Status",
    responseProvided: "Response provided",
    isActive: "Account status",
    role: "Role",
    fullName: "Full name",
    email: "Email",
    title: "Title",
    name: "Name"
};

export const metaLabel = (key) => {
    const raw = String(key || "");
    if (META_LABELS[raw]) return META_LABELS[raw];
    const spaced = raw
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[_-]+/g, " ")
        .trim();
    if (!spaced) return raw || "Value";
    return spaced
        .split(/\s+/)
        .map((word, index) => {
            if (/^id$/i.test(word)) return "ID";
            if (index === 0) return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
            if (/^[A-Z0-9]+$/.test(word)) return word;
            return word.toLowerCase();
        })
        .join(" ");
};

export const formatFieldValue = (key, value) => {
    if (value === null || value === undefined || value === "") return "—";
    if (value === REDACTED_VALUE) return "Redacted";
    if (typeof value === "boolean") {
        if (/active/i.test(String(key || ""))) return value ? "Active" : "Inactive";
        return value ? "Yes" : "No";
    }
    if (Array.isArray(value)) {
        if (!value.length) return "None";
        if (key === "changed") return value.map((item) => metaLabel(item)).join(", ");
        if (value.some((item) => item && typeof item === "object")) {
            return JSON.stringify(value, null, 2);
        }
        return value.map((item) => formatFieldValue(key, item)).join(", ");
    }
    if (isPlainObject(value)) return JSON.stringify(value, null, 2);
    return String(value);
};

export const isComplexMetaValue = (value) =>
    isPlainObject(value) ||
    (Array.isArray(value) && value.some((item) => item && typeof item === "object")) ||
    (typeof value === "string" && value.length > 80);

const sameValue = (a, b) => {
    if (a === b) return true;
    if (typeof a !== typeof b) return false;
    if (a && b && typeof a === "object") {
        try {
            return JSON.stringify(a) === JSON.stringify(b);
        } catch {
            return false;
        }
    }
    return false;
};

/**
 * Splits sanitized metadata into before/after change rows plus plain details.
 * `beforeStatus`/`afterStatus` pairs become a single "Status" change row.
 */
export const buildMetadataView = (metadata) => {
    if (!hasMetadata(metadata)) return { changes: [], details: [], empty: true };

    const safe = sanitizeMetadata(metadata);
    const changes = [];
    const consumed = new Set();

    const hasBeforeAfter = safe.before !== undefined || safe.after !== undefined;
    if (hasBeforeAfter) {
        consumed.add("before");
        consumed.add("after");
        consumed.add("changed");
        const changedKeys = Array.isArray(safe.changed)
            ? safe.changed.map((item) => String(item))
            : [];

        if (isPlainObject(safe.before) || isPlainObject(safe.after)) {
            const oldObj = isPlainObject(safe.before) ? safe.before : {};
            const newObj = isPlainObject(safe.after) ? safe.after : {};
            const keys = [
                ...new Set([...changedKeys, ...Object.keys(oldObj), ...Object.keys(newObj)])
            ];
            keys.forEach((key) => {
                if (BLOCKED_KEYS.has(key)) return;
                const oldValue = oldObj[key];
                const newValue = newObj[key];
                const listed = changedKeys.includes(key);
                if (!listed && sameValue(oldValue, newValue)) return;
                changes.push({
                    key,
                    label: metaLabel(key),
                    oldValue,
                    newValue
                });
            });
        } else if (!sameValue(safe.before, safe.after)) {
            changes.push({
                key: "value",
                label: "Value",
                oldValue: safe.before,
                newValue: safe.after
            });
        }
    }

    if (safe.beforeStatus !== undefined || safe.afterStatus !== undefined) {
        consumed.add("beforeStatus");
        consumed.add("afterStatus");
        if (!sameValue(safe.beforeStatus, safe.afterStatus)) {
            changes.push({
                key: "status",
                label: "Status",
                oldValue: safe.beforeStatus,
                newValue: safe.afterStatus
            });
        }
    }

    const details = [];
    Object.keys(safe).forEach((key) => {
        if (consumed.has(key) || BLOCKED_KEYS.has(key)) return;
        details.push({ key, label: metaLabel(key), value: safe[key] });
    });

    return {
        changes,
        details,
        empty: changes.length === 0 && details.length === 0
    };
};
