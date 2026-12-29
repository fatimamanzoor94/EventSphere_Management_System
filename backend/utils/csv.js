/**
 * Shared CSV export helpers.
 * All CSV exports use UTF-8 BOM, consistent date formatting, readable headers
 * and neutralise spreadsheet formula injection.
 */

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;
const CSV_FORMULA_PADDED = /^\s+[=+\-@]/;

const csvSafeCell = (value) => {
    let text = value == null ? "" : String(value);
    // Neutralise spreadsheet formulas, including cells padded with whitespace.
    if (CSV_FORMULA_PREFIX.test(text) || CSV_FORMULA_PADDED.test(text)) {
        text = `'${text}`;
    }
    if (/[",\n\r]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
};

const PK_TIME_ZONE = "Asia/Karachi";

const toValidDate = (value) => {
    if (value === null || value === undefined || value === "") return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

/** e.g. "24 Dec 2026" in Pakistan Standard Time. */
const formatCsvDate = (value, fallback = "—") => {
    const date = toValidDate(value);
    if (!date) return fallback;
    return date.toLocaleDateString("en-GB", {
        timeZone: PK_TIME_ZONE,
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
};

/** e.g. "24 Dec 2026, 11:20 am" in Pakistan Standard Time. */
const formatCsvDateTime = (value, fallback = "—") => {
    const date = toValidDate(value);
    if (!date) return fallback;
    return date.toLocaleString("en-GB", {
        timeZone: PK_TIME_ZONE,
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
};

/** Normalises the `format` query parameter for export endpoints. */
const resolveExportFormat = (value) => {
    const raw = String(value ?? "xlsx").trim().toLowerCase();
    if (["xlsx", "excel", "excel (.xlsx)"].includes(raw)) return "xlsx";
    if (raw === "csv") return "csv";
    return null;
};

const emptyToDash = (value, fallback = "—") =>
    value === null || value === undefined || value === "" ? fallback : value;

/**
 * Sends a complete CSV attachment with BOM and consistent line endings.
 * `rows` is an array of arrays aligned with `headers`.
 */
const sendCsv = (res, filenameBase, headers, rows) => {
    const lines = [headers, ...rows].map((row) => row.map(csvSafeCell).join(","));
    const payload = Buffer.from(`\uFEFF${lines.join("\r\n")}\r\n`, "utf8");

    res.status(200);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.csv"`);
    res.setHeader("Content-Length", payload.length);
    res.setHeader("Cache-Control", "no-store");
    res.end(payload);
};

module.exports = {
    CSV_FORMULA_PREFIX,
    CSV_FORMULA_PADDED,
    csvSafeCell,
    resolveExportFormat,
    formatCsvDate,
    formatCsvDateTime,
    emptyToDash,
    sendCsv,
    toValidDate
};
