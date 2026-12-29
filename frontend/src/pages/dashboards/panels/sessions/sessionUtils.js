import { formatDate, formatTime } from "../../../../utils/format";
import { clamp } from "../venue/venueUtils";

/* Shared helpers for the organizer speakers & sessions workspace. */

export const PK_TZ = "Asia/Karachi";

export const SESSION_VIEWS = ["agenda", "sessions", "speakers"];

export const SESSION_STATUSES = [
    "Scheduled",
    "Ongoing",
    "Completed",
    "Cancelled"
];

export const ACTIVE_SESSION_STATUSES = ["Scheduled", "Ongoing"];

export const emptySessionFilters = () => ({
    search: "",
    status: "",
    location: "",
    date: "",
    sortBy: "startTime",
    order: "asc",
    page: 1,
    limit: 10
});

export const speakerOf = (session) => {
    const speaker = session?.speaker;
    return speaker && typeof speaker === "object" ? speaker : null;
};

export const speakerIdOf = (session) => {
    const speaker = session?.speaker;
    if (!speaker) return "";
    return String(typeof speaker === "object" ? speaker._id || "" : speaker);
};

export const speakerNameOf = (session) => {
    const speaker = speakerOf(session);
    return speaker?.fullName || "Unassigned";
};

export const registeredOf = (session) => {
    const value = Number(session?.registeredCount);
    return Number.isFinite(value) && value > 0 ? value : 0;
};

export const capacityOf = (session) => {
    const value = Number(session?.capacity);
    return Number.isFinite(value) && value > 0 ? value : 0;
};

export const fillPercent = (session) => {
    const capacity = capacityOf(session);
    if (!capacity) return 0;
    return clamp(Math.round((registeredOf(session) / capacity) * 100), 0, 100);
};

export const sessionDayKey = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: PK_TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(date);
};

const dateFromDayKey = (key) => new Date(`${key}T12:00:00+05:00`);

export const dayLabel = (key) => {
    if (!key) return "Date not set";
    return formatDate(dateFromDayKey(key), {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });
};

export const shortDayLabel = (key) => {
    if (!key) return "No date";
    return formatDate(dateFromDayKey(key), {
        weekday: "short",
        day: "numeric",
        month: "short"
    });
};

export const timeRangeLabel = (session) =>
    `${formatTime(session?.startTime)} \u2013 ${formatTime(session?.endTime)}`;

export const sessionDateTimeLabel = (session) =>
    `${formatDate(session?.startTime)} \u00b7 ${timeRangeLabel(session)}`;

export const groupSessionsByDay = (sessions = []) => {
    const groups = new Map();

    sessions.forEach((session) => {
        const key = sessionDayKey(session.startTime) || "unknown";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(session);
    });

    return [...groups.keys()]
        .sort((a, b) => {
            if (a === "unknown") return 1;
            if (b === "unknown") return -1;
            return a.localeCompare(b);
        })
        .map((key) => ({
            key,
            label: dayLabel(key === "unknown" ? "" : key),
            shortLabel: shortDayLabel(key === "unknown" ? "" : key),
            sessions: [...groups.get(key)].sort(
                (a, b) =>
                    new Date(a.startTime).getTime() -
                    new Date(b.startTime).getTime()
            )
        }));
};

/**
 * Client-side, visual-only overlap detector. Two active sessions in the same
 * hall on the same day conflict when their start/end windows intersect.
 */
export const findOverlapMap = (sessions = []) => {
    const map = new Map();
    const active = sessions.filter((session) =>
        ACTIVE_SESSION_STATUSES.includes(session.status)
    );

    active.forEach((session, index) => {
        const start = new Date(session.startTime).getTime();
        const end = new Date(session.endTime).getTime();
        const location = String(session.location || "").trim().toLowerCase();
        const day = sessionDayKey(session.startTime);

        if (!day || !location || Number.isNaN(start) || Number.isNaN(end)) {
            return;
        }

        active.slice(index + 1).forEach((other) => {
            if (
                String(other.location || "").trim().toLowerCase() !== location
            ) {
                return;
            }
            if (sessionDayKey(other.startTime) !== day) return;

            const otherStart = new Date(other.startTime).getTime();
            const otherEnd = new Date(other.endTime).getTime();
            if (Number.isNaN(otherStart) || Number.isNaN(otherEnd)) return;

            if (start < otherEnd && otherStart < end) {
                if (!map.has(session._id)) map.set(session._id, []);
                if (!map.has(other._id)) map.set(other._id, []);
                map.get(session._id).push(other.title || "Untitled session");
                map.get(other._id).push(session.title || "Untitled session");
            }
        });
    });

    return map;
};

export const sessionStatusCounts = (sessions = []) => {
    const counts = { all: sessions.length };
    SESSION_STATUSES.forEach((status) => {
        counts[status] = sessions.filter(
            (session) => session.status === status
        ).length;
    });
    return counts;
};

export const sessionStatusSummary = (counts = {}) => {
    const parts = SESSION_STATUSES.filter(
        (status) => Number(counts[status]) > 0
    ).map((status) => `${Number(counts[status])} ${status.toLowerCase()}`);

    return parts.length ? parts.join(" \u00b7 ") : "For this expo";
};

export const computeSessionKpis = (sessions = []) => {
    const registrations = sessions.reduce(
        (total, session) => total + registeredOf(session),
        0
    );
    const totalCapacity = sessions.reduce(
        (total, session) => total + capacityOf(session),
        0
    );
    const seatFill = totalCapacity
        ? clamp(
              Math.round((registrations / totalCapacity) * 1000) / 10,
              0,
              100
          )
        : 0;
    const average = sessions.length
        ? Math.round(registrations / sessions.length)
        : 0;

    return {
        registrations,
        totalCapacity,
        seatFill,
        average,
        statusCounts: sessionStatusCounts(sessions)
    };
};

export const matchesSessionSearch = (session, query) => {
    const needle = String(query || "").trim().toLowerCase();
    if (!needle) return true;

    return [
        session?.title,
        session?.description,
        session?.topic,
        session?.location,
        speakerNameOf(session)
    ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(needle);
};

export const filterSessions = (sessions = [], filters = {}) =>
    sessions.filter((session) => {
        if (filters.status && session.status !== filters.status) return false;
        if (filters.location && session.location !== filters.location) {
            return false;
        }
        if (
            filters.date &&
            sessionDayKey(session.startTime) !== filters.date
        ) {
            return false;
        }
        return matchesSessionSearch(session, filters.search);
    });

export const sortSessions = (sessions = [], sortBy = "startTime", order = "asc") => {
    const direction = order === "desc" ? -1 : 1;
    const valueOf = (session) => {
        if (sortBy === "title") return String(session.title || "").toLowerCase();
        if (sortBy === "registeredCount") return registeredOf(session);
        if (sortBy === "capacity") return capacityOf(session);
        return new Date(session.startTime).getTime() || 0;
    };

    return [...sessions].sort((a, b) => {
        const left = valueOf(a);
        const right = valueOf(b);
        if (typeof left === "string" || typeof right === "string") {
            return String(left).localeCompare(String(right)) * direction;
        }
        return (left - right) * direction;
    });
};

export const slicePage = (items = [], page = 1, limit = 10) => {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const currentPage = clamp(Number(page) || 1, 1, totalPages);
    const start = (currentPage - 1) * limit;

    return {
        items: items.slice(start, start + limit),
        pagination: { total, currentPage, totalPages }
    };
};

export const sessionDateOptions = (sessions = []) => {
    const keys = [
        ...new Set(
            sessions
                .map((session) => sessionDayKey(session.startTime))
                .filter(Boolean)
        )
    ].sort();

    return keys.map((key) => ({ value: key, label: dayLabel(key) }));
};

export const sessionLocationOptions = (sessions = []) =>
    [...new Set(
        sessions
            .map((session) => String(session.location || "").trim())
            .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b));

export const speakerSessionMap = (sessions = []) => {
    const map = new Map();

    sessions.forEach((session) => {
        const id = speakerIdOf(session);
        if (!id) return;
        if (!map.has(id)) map.set(id, []);
        map.get(id).push(session);
    });

    return map;
};

export const speakerStatusCounts = (speakers = []) => ({
    all: speakers.length,
    Active: speakers.filter((speaker) => speaker.status === "Active").length,
    Inactive: speakers.filter((speaker) => speaker.status === "Inactive").length
});

export const speakerStatusSummary = (counts = {}) => {
    const active = Number(counts.Active) || 0;
    const inactive = Number(counts.Inactive) || 0;
    if (!active && !inactive) return "For this expo";
    return `${active} active \u00b7 ${inactive} inactive`;
};

export const filterSpeakers = (speakers = [], filters = {}) => {
    const needle = String(filters.search || "").trim().toLowerCase();

    return speakers.filter((speaker) => {
        if (filters.status && speaker.status !== filters.status) return false;
        if (!needle) return true;

        return [
            speaker.fullName,
            speaker.designation,
            speaker.organization,
            ...(Array.isArray(speaker.expertise) ? speaker.expertise : [])
        ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(needle);
    });
};
