/**
 * Framework-free helpers shared by every dashboard/report chart:
 * row normalization, month label formatting, integer axis ticks and clean
 * label truncation. Kept out of charts.jsx so panels can normalize data
 * without pulling Recharts into their own chunk.
 */

const MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

export const toNumber = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
};

/** "2026-12" -> "Dec 2026"; anything else is returned unchanged. */
export const formatMonthLabel = (value) => {
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(value ?? "").trim());
    if (!match) return null;
    return `${MONTH_NAMES[Number(match[2]) - 1]} ${match[1]}`;
};

const cleanText = (value) => {
    if (value === undefined || value === null) return "";
    return String(value).replace(/\s+/g, " ").trim();
};

const pickValue = (item) => {
    const candidates = [
        item?.value,
        item?.count,
        item?.registrations,
        item?.views,
        item?.total
    ];
    const found = candidates.find((v) => v !== undefined && v !== null && v !== "");
    return toNumber(found);
};

const boothDisplay = (boothNumber, boothName) => {
    const number = cleanText(boothNumber);
    const name = cleanText(boothName);
    if (!number && !name) return null;
    return {
        /* Axis / legend label: the real booth number, falling back to its name. */
        name: number || name,
        /* Tooltip label: both when available so nothing is hidden. */
        fullName: number && name && name !== number ? `${number} · ${name}` : (number || name)
    };
};

const normalizeRow = (item, index) => {
    if (item === null || item === undefined) return null;

    if (typeof item !== "object") {
        const raw = cleanText(item) || `Item ${index + 1}`;
        const name = formatMonthLabel(raw) || raw;
        return { name, fullName: name, value: 1 };
    }

    const booth = boothDisplay(item.boothNumber, item.boothName);
    if (booth) {
        return { ...item, ...booth, value: pickValue(item) };
    }

    const raw = [
        item.name,
        item.label,
        item.title,
        item.role,
        item.status,
        item.sessionTitle,
        item.month,
        item.date
    ]
        .map(cleanText)
        .find(Boolean);

    const name = raw ? (formatMonthLabel(raw) || raw) : `Item ${index + 1}`;
    return { ...item, name, fullName: name, value: pickValue(item) };
};

/**
 * Converts any analytics shape (array of objects, array of strings, or a
 * `{ label: count }` map) into `{ ...item, name, fullName, value }` rows.
 * Booth rows resolve to the real booth number/name instead of "Item N", and
 * `YYYY-MM` months are rendered as "Mon YYYY".
 */
export const toRows = (value) => {
    try {
        if (Array.isArray(value)) {
            return value.map(normalizeRow).filter(Boolean);
        }
        if (value && typeof value === "object") {
            return Object.entries(value).map(([name, count]) => {
                const label = formatMonthLabel(name) || name;
                return { name: label, fullName: label, value: toNumber(count) };
            });
        }
        return [];
    } catch (error) {
        console.error("Chart data normalization failed:", error, value);
        return [];
    }
};

/**
 * Builds whole-number Y-axis ticks that scale with the data: the axis top is
 * rounded up to a clean integer step with roughly 4–6 ticks.
 */
export const buildIntegerTicks = (rawMax) => {
    const max = Math.max(0, Math.ceil(toNumber(rawMax)));
    if (max <= 5) {
        return {
            ticks: Array.from({ length: max + 1 }, (_, index) => index),
            max
        };
    }

    const rough = max / 5;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const normalized = rough / magnitude;
    const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    const step = Math.max(1, Math.round(factor * magnitude));
    const axisMax = Math.ceil(max / step) * step;
    const ticks = [];
    for (let tick = 0; tick <= axisMax; tick += step) ticks.push(tick);
    return { ticks, max: axisMax };
};

/** Clips a label to `maxChars` including the ellipsis. */
export const truncateLabel = (label, maxChars = 16) => {
    const text = String(label ?? "");
    if (text.length <= maxChars) return text;
    return `${text.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
};

/**
 * Decides which category ticks stay visible and how many characters fit in
 * each visible label, based on the measured plot width. First and last ticks
 * are always kept so time series stay anchored.
 */
export const getBarTickLayout = (plotWidth, count) => {
    const safeCount = Math.max(1, count);
    const safePlotWidth = Math.max(120, plotWidth);
    /* ~66px comfortably fits an 8-character "Dec 2026" label at 12px. */
    const minLabelSlot = 66;
    const maxVisible = Math.max(2, Math.floor(safePlotWidth / minLabelSlot));

    let visibleIndices;
    if (safeCount <= maxVisible) {
        visibleIndices = Array.from({ length: safeCount }, (_, i) => i);
    } else {
        const step = (safeCount - 1) / (maxVisible - 1);
        visibleIndices = [...new Set(
            Array.from({ length: maxVisible }, (_, i) => Math.round(i * step))
        )];
    }

    const gaps = visibleIndices
        .slice(1)
        .map((index, i) => index - visibleIndices[i]);
    const minGapBands = gaps.length > 0 ? Math.min(...gaps) : safeCount;
    const slotWidth = (safePlotWidth / safeCount) * Math.max(1, minGapBands);

    return {
        visibleIndices,
        maxChars: Math.max(6, Math.min(22, Math.floor((slotWidth - 8) / 6.4)))
    };
};
