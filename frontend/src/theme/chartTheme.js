/**
 * Single source of truth for every dashboard/report chart color and shared
 * Recharts style. Individual pages must never hardcode a chart color: import
 * the palette / helpers from here.
 *
 * Brand chart palette (only these four colors are used for chart data):
 *   Navy   #2E2560
 *   Blue   #5B84D9
 *   Pink   #D946A6
 *   Purple #8064A8
 */

export const CHART_PALETTE = Object.freeze({
    navy: "#2E2560",
    blue: "#5B84D9",
    pink: "#D946A6",
    purple: "#8064A8"
});

/* Ordered fallback palette for series without a semantic color. */
export const CHART_COLORS = Object.freeze([
    CHART_PALETTE.navy,
    CHART_PALETTE.blue,
    CHART_PALETTE.pink,
    CHART_PALETTE.purple
]);

/* Every bar/line series shares one color so charts read as one system. */
export const CHART_SERIES_COLOR = CHART_PALETTE.purple;

/* Users by role donut: one fixed color per platform role. */
export const ROLE_COLORS = Object.freeze({
    admin: CHART_PALETTE.navy,
    organizer: CHART_PALETTE.purple,
    exhibitor: CHART_PALETTE.pink,
    attendee: CHART_PALETTE.blue
});

/* Non-status category slices (e.g. Expo vs Session registrations). */
export const CATEGORY_COLORS = Object.freeze({
    expo: CHART_PALETTE.blue,
    session: CHART_PALETTE.purple
});

/* Booth occupancy states shown on the organizer dashboard. */
export const BOOTH_OCCUPANCY_COLORS = Object.freeze({
    available: CHART_PALETTE.navy,
    reserved: CHART_PALETTE.blue,
    occupied: CHART_PALETTE.purple
});

/* Attendee session attendance states (derived from real registrations). */
export const SESSION_STATUS_COLORS = Object.freeze({
    upcoming: CHART_PALETTE.blue,
    attended: CHART_PALETTE.purple,
    missed: CHART_PALETTE.navy,
    cancelled: CHART_PALETTE.pink,
    canceled: CHART_PALETTE.pink
});

/*
 * Fixed status → color mapping used everywhere:
 *   Purple — Approved / Published / Confirmed
 *   Blue   — Pending / Draft
 *   Pink   — Cancelled / Rejected
 *   Navy   — Completed / every other status
 */
export const STATUS_COLOR_MAP = Object.freeze({
    approved: CHART_PALETTE.purple,
    published: CHART_PALETTE.purple,
    confirmed: CHART_PALETTE.purple,
    pending: CHART_PALETTE.blue,
    draft: CHART_PALETTE.blue,
    cancelled: CHART_PALETTE.pink,
    canceled: CHART_PALETTE.pink,
    rejected: CHART_PALETTE.pink,
    completed: CHART_PALETTE.navy,
    other: CHART_PALETTE.navy
});

const normalizeKey = (value) => String(value ?? "").trim().toLowerCase();

export const getStatusColor = (status) =>
    STATUS_COLOR_MAP[normalizeKey(status)] || CHART_PALETTE.navy;

export const getRoleColor = (role) => ROLE_COLORS[normalizeKey(role)] || null;

export const getCategoryColor = (name) =>
    CATEGORY_COLORS[normalizeKey(name)] || null;

export const getBoothOccupancyColor = (status) =>
    BOOTH_OCCUPANCY_COLORS[normalizeKey(status)] || null;

export const getSessionStatusColor = (status) =>
    SESSION_STATUS_COLORS[normalizeKey(status)] || null;

/**
 * Resolves one slice/legend color from its label. Semantic mappings win over
 * the fixed status mapping; anything unknown falls back to Navy ("Other").
 */
export const getSeriesColor = (name) => {
    const key = normalizeKey(name);
    if (ROLE_COLORS[key]) return ROLE_COLORS[key];
    if (CATEGORY_COLORS[key]) return CATEGORY_COLORS[key];
    if (BOOTH_OCCUPANCY_COLORS[key]) return BOOTH_OCCUPANCY_COLORS[key];
    if (SESSION_STATUS_COLORS[key]) return SESSION_STATUS_COLORS[key];
    return getStatusColor(name);
};

export const getChartColors = (data = []) => {
    if (!Array.isArray(data)) return [];
    return data.map((item) => getSeriesColor(item?.name));
};

export const CHART_GRADIENTS = Object.freeze({
    primary: Object.freeze({
        id: "chart-gradient-primary",
        stroke: CHART_PALETTE.purple,
        from: "rgba(128,100,168,0.28)",
        to: "rgba(128,100,168,0)"
    }),
    secondary: Object.freeze({
        id: "chart-gradient-secondary",
        stroke: CHART_PALETTE.pink,
        from: "rgba(217,70,166,0.22)",
        to: "rgba(217,70,166,0)"
    })
});

export const CHART_STYLE = Object.freeze({
    /* Height of the chart body (plot/donut + legend). Identical for every
       chart so cards line up in the two-column grid. */
    height: 280,
    lineStroke: CHART_PALETTE.purple,
    grid: "#E4DDF0",
    axis: "#6B6889",
    axisFontSize: 12,
    surface: "#FFFFFF",
    barGradientFromOpacity: 1,
    barGradientToOpacity: 0.82,
    hoverBand: "rgba(128,100,168,0.08)",
    tooltip: Object.freeze({
        background: "#FFFFFF",
        border: "1px solid #E4DDF0",
        borderRadius: 12,
        boxShadow: "0 10px 30px rgba(48,36,92,0.12)",
        color: "#3B3857",
        titleColor: "#15132D",
        padding: "10px 12px"
    }),
    centerLabel: "#6B6889",
    centerValue: "#15132D",
    legendText: "#4B4866",
    legendValue: "#15132D",
    emptyBg: "#EEF2FF",
    emptyIcon: CHART_PALETTE.purple,
    emptyText: "#6B6889",
    loadingBg: "#F4F2FA",
    loadingBlock: "#E4DDF0",
    errorBg: "rgba(128,100,168,0.12)",
    errorIcon: CHART_PALETTE.purple,
    errorText: "#6B6889"
});

export const chartAnimation = Object.freeze({
    duration: 700,
    easing: "ease-out",
    isDisabled: () =>
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
});

export const chartTooltipContentStyle = Object.freeze({
    background: CHART_STYLE.tooltip.background,
    borderRadius: CHART_STYLE.tooltip.borderRadius,
    border: CHART_STYLE.tooltip.border,
    boxShadow: CHART_STYLE.tooltip.boxShadow,
    color: CHART_STYLE.tooltip.color,
    fontSize: 12,
    padding: CHART_STYLE.tooltip.padding
});

export const chartTooltipLabelStyle = Object.freeze({
    color: CHART_STYLE.tooltip.titleColor,
    fontWeight: 700,
    marginBottom: 2
});

export const chartTooltipItemStyle = Object.freeze({
    color: CHART_STYLE.tooltip.color,
    padding: 0
});
