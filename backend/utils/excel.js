const ExcelJS = require("exceljs");

const { toValidDate } = require("./csv");

/**
 * Shared ExcelJS workbook builder for every server-side XLSX export.
 *
 * Every sheet has:
 *  - a bold brand-coloured title row
 *  - an export date row (Asia/Karachi)
 *  - a bold white-on-#2E2560 header row with thin borders
 *  - a frozen header (title/date/header rows stay visible while scrolling)
 *  - an auto-filter over the header row
 *  - fitted column widths (long text wraps with a sensible upper bound)
 *  - real date/number/currency cells with Excel number formats
 *  - formula-injection protection for text cells
 */

const BRAND_HEADER_FILL = "FF2E2560";
const BRAND_TITLE_COLOR = "FF2E2560";
const HEADER_FONT_COLOR = "FFFFFFFF";
const BODY_FONT_COLOR = "FF15132D";
const MUTED_FONT_COLOR = "FF6B6889";
const BORDER_COLOR = "FFE4DDF0";
const PK_TIME_ZONE = "Asia/Karachi";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const FORMULA_PADDED = /^\s+[=+\-@]/;

const safeText = (value, fallback = "—") => {
    if (value === null || value === undefined) return fallback;
    let text = String(value);
    if (text === "") return fallback;
    if (FORMULA_PREFIX.test(text) || FORMULA_PADDED.test(text)) {
        text = `'${text}`;
    }
    return text;
};

const formatDatePK = (value, fallback = "—") => {
    const date = toValidDate(value);
    if (!date) return fallback;
    return date.toLocaleDateString("en-GB", {
        timeZone: PK_TIME_ZONE,
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
};

const formatDateTimePK = (value, fallback = "—") => {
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

const DATE_NUM_FMT = "dd mmm yyyy";
const DATETIME_NUM_FMT = "dd mmm yyyy, hh:mm AM/PM";
const CURRENCY_NUM_FMT = '"Rs" #,##0';
const INTEGER_NUM_FMT = "#,##0";

/* Excel serial dates have no timezone: store Pakistan wall-clock components so
   a cell shows the same date/time users see in the UI (e.g. 24 Dec 2026). */
const pkDateParts = (date) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: PK_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23"
    }).formatToParts(date);
    const read = (type) =>
        Number(parts.find((part) => part.type === type)?.value || 0);
    return {
        year: read("year"),
        month: read("month"),
        day: read("day"),
        hour: read("hour"),
        minute: read("minute"),
        second: read("second")
    };
};

const toExcelDateValue = (date) => {
    const { year, month, day } = pkDateParts(date);
    return new Date(Date.UTC(year, month - 1, day));
};

const toExcelDateTimeValue = (date) => {
    const { year, month, day, hour, minute, second } = pkDateParts(date);
    return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
};

const formatExcelDateValue = (date, includeTime = false) => {
    if (includeTime) {
        return date.toLocaleString("en-GB", {
            timeZone: "UTC",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    }
    return date.toLocaleDateString("en-GB", {
        timeZone: "UTC",
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
};

/* ------------------------------------------------------------
   Cell builders (exported so controllers can mix types in one column)
   ------------------------------------------------------------ */
const textCell = (value, options = {}) => ({
    value: safeText(value, options.empty ?? "—"),
    wrap: Boolean(options.wrap)
});

const integerCell = (value, options = {}) => {
    if (value === null || value === undefined || value === "") {
        return { value: safeText(value, options.empty ?? "—"), wrap: false };
    }
    const number = Number(value);
    if (!Number.isFinite(number)) {
        return { value: safeText(value, options.empty ?? "—"), wrap: false };
    }
    return { value: number, numFmt: options.numFmt || INTEGER_NUM_FMT, wrap: false };
};

const currencyCell = (value, options = {}) => {
    if (value === null || value === undefined || value === "") {
        return { value: safeText(value, options.empty ?? "—"), wrap: false };
    }
    const number = Number(value);
    if (!Number.isFinite(number)) {
        return { value: safeText(value, options.empty ?? "—"), wrap: false };
    }
    return { value: number, numFmt: options.numFmt || CURRENCY_NUM_FMT, wrap: false };
};

const dateCell = (value, options = {}) => {
    const date = toValidDate(value);
    if (!date) {
        return { value: safeText(null, options.empty ?? "—"), wrap: false };
    }
    return { value: toExcelDateValue(date), numFmt: options.numFmt || DATE_NUM_FMT, wrap: false };
};

const datetimeCell = (value, options = {}) => {
    const date = toValidDate(value);
    if (!date) {
        return { value: safeText(null, options.empty ?? "—"), wrap: false };
    }
    return { value: toExcelDateTimeValue(date), numFmt: options.numFmt || DATETIME_NUM_FMT, wrap: false };
};

const formatCellForWidth = (spec) => {
    const { value, numFmt } = spec;
    if (value instanceof Date) {
        return formatExcelDateValue(value, numFmt === DATETIME_NUM_FMT);
    }
    if (typeof value === "number") {
        if (numFmt === CURRENCY_NUM_FMT) {
            return `Rs ${value.toLocaleString("en-US")}`;
        }
        return numFmt === INTEGER_NUM_FMT || !numFmt
            ? value.toLocaleString("en-US")
            : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
    }
    return String(value ?? "");
};

const buildCellSpec = (column, rawValue, row) => {
    if (typeof column.cell === "function") {
        const spec = column.cell(rawValue, row);
        if (spec && typeof spec === "object" && Object.prototype.hasOwnProperty.call(spec, "value")) {
            return spec;
        }
        return { value: spec };
    }

    const options = { empty: column.empty, wrap: column.wrap, numFmt: column.numFmt };
    switch (column.format) {
        case "integer":
            return integerCell(rawValue, options);
        case "currency":
            return currencyCell(rawValue, options);
        case "date":
            return dateCell(rawValue, options);
        case "datetime":
            return datetimeCell(rawValue, options);
        default:
            return textCell(rawValue, options);
    }
};

const sanitizeSheetName = (name, fallback = "Sheet") => {
    const cleaned = String(name || "")
        .replace(/[\\/*?:[\]]/g, " ")
        .trim()
        .slice(0, 31);
    return cleaned || fallback;
};

const thinBorder = {
    top: { style: "thin", color: { argb: BORDER_COLOR } },
    left: { style: "thin", color: { argb: BORDER_COLOR } },
    bottom: { style: "thin", color: { argb: BORDER_COLOR } },
    right: { style: "thin", color: { argb: BORDER_COLOR } }
};

const createWorkbook = () => {
    const workbook = new ExcelJS.Workbook();
    const now = new Date();
    workbook.creator = "EventSphere";
    workbook.lastModifiedBy = "EventSphere";
    workbook.created = now;
    workbook.modified = now;
    return workbook;
};

/**
 * Adds one consistently styled worksheet.
 *
 * columns: [{ header, key?, value?: (row) => raw, format?, empty?, wrap?, numFmt?, minWidth?, maxWidth?, cell? }]
 * rows: array of objects/values passed to column.value(row) (or row[column.key]).
 */
const addSheet = (workbook, {
    name,
    title,
    subtitle,
    columns = [],
    rows = [],
    exportDate = new Date(),
    emptyText = null
}) => {
    if (!columns.length) {
        throw new Error("addSheet requires at least one column.");
    }

    const columnCount = columns.length;
    const worksheet = workbook.addWorksheet(sanitizeSheetName(name), {
        properties: { defaultRowHeight: 18, tabColor: { argb: "FF2E2560" } },
        views: []
    });

    const lastColumnLetter = worksheet.getColumn(columnCount).letter;
    const titleText = safeText(title || "EventSphere Export", "EventSphere Export");

    if (columnCount > 1) {
        worksheet.mergeCells(1, 1, 1, columnCount);
        worksheet.mergeCells(2, 1, 2, columnCount);
    }
    const titleCell = worksheet.getCell(1, 1);
    titleCell.value = titleText;
    titleCell.font = { name: "Calibri", size: 16, bold: true, color: { argb: BRAND_TITLE_COLOR } };
    titleCell.alignment = { vertical: "middle", horizontal: "left" };
    worksheet.getRow(1).height = 27;

    const exportLine = subtitle || `Exported: ${formatDateTimePK(exportDate)} (PKT)`;
    const metaCell = worksheet.getCell(2, 1);
    metaCell.value = exportLine;
    metaCell.font = { name: "Calibri", size: 10, color: { argb: MUTED_FONT_COLOR } };
    metaCell.alignment = { vertical: "middle", horizontal: "left" };
    worksheet.getRow(2).height = 17;
    worksheet.getRow(3).height = 6;

    const headerRowNumber = 4;
    const headerRow = worksheet.getRow(headerRowNumber);
    headerRow.height = 23;

    columns.forEach((column, index) => {
        const cell = headerRow.getCell(index + 1);
        cell.value = String(column.header ?? "");
        cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: HEADER_FONT_COLOR } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND_HEADER_FILL } };
        cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
        cell.border = thinBorder;
    });

    // Fitted widths are computed from the header and every formatted cell.
    const widthCandidates = columns.map((column) => String(column.header ?? "").length + 2);

    rows.forEach((row, rowIndex) => {
        const excelRow = worksheet.getRow(headerRowNumber + 1 + rowIndex);
        columns.forEach((column, columnIndex) => {
            const rawValue =
                typeof column.value === "function"
                    ? column.value(row)
                    : column.key !== undefined
                      ? row?.[column.key]
                      : undefined;
            const spec = buildCellSpec(column, rawValue, row);
            const cell = excelRow.getCell(columnIndex + 1);

            cell.value = spec.value;
            if (spec.numFmt) cell.numFmt = spec.numFmt;
            cell.border = thinBorder;
            cell.font = { name: "Calibri", size: 10.5, color: { argb: BODY_FONT_COLOR } };
            cell.alignment = {
                vertical: "top",
                horizontal: typeof spec.value === "number" ? "right" : "left",
                wrapText: Boolean(spec.wrap || spec.wrapText),
                indent: typeof spec.value === "number" ? 0 : 0
            };

            const display = formatCellForWidth(spec);
            const longestLine = display
                .split(/\r?\n/)
                .reduce((max, line) => Math.max(max, line.length), 0);
            // Wrapped columns stay readable at their capped width.
            const candidate = spec.wrap ? Math.min(longestLine, column.maxWidth || 60) : longestLine;
            if (candidate + 2 > widthCandidates[columnIndex]) {
                widthCandidates[columnIndex] = candidate + 2;
            }
        });
    });

    columns.forEach((column, index) => {
        const minWidth = column.minWidth || 10;
        const maxWidth = column.maxWidth || 50;
        const width = Math.min(Math.max(widthCandidates[index], minWidth), maxWidth);
        worksheet.getColumn(index + 1).width = width;
    });

    if (rows.length === 0 && emptyText) {
        const emptyRowNumber = headerRowNumber + 1;
        if (columnCount > 1) {
            worksheet.mergeCells(emptyRowNumber, 1, emptyRowNumber, columnCount);
        }
        const emptyCell = worksheet.getCell(emptyRowNumber, 1);
        emptyCell.value = emptyText;
        emptyCell.font = { name: "Calibri", size: 10.5, italic: true, color: { argb: MUTED_FONT_COLOR } };
        emptyCell.alignment = { vertical: "middle", horizontal: "left" };
    }

    worksheet.autoFilter = {
        from: { row: headerRowNumber, column: 1 },
        to: { row: headerRowNumber, column: columnCount }
    };

    // Title, export date and header row are all frozen above the data.
    worksheet.views = [
        {
            state: "frozen",
            ySplit: headerRowNumber,
            topLeftCell: `A${headerRowNumber + 1}`,
            activeCell: `A${headerRowNumber + 1}`,
            showGridLines: true
        }
    ];

    // Keep a valid print area spanning the export width.
    worksheet.pageSetup = {
        orientation: columnCount > 6 ? "landscape" : "portrait",
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0
    };

    return worksheet;
};

const workbookToBuffer = async (workbook) => {
    const data = await workbook.xlsx.writeBuffer();
    return Buffer.isBuffer(data) ? data : Buffer.from(data);
};

/** Sends an XLSX attachment generated from a workbook. */
const sendWorkbook = async (res, workbook, filenameBase) => {
    const buffer = await workbookToBuffer(workbook);
    res.status(200);
    res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.xlsx"`);
    res.setHeader("Content-Length", buffer.length);
    res.setHeader("Cache-Control", "no-store");
    res.end(buffer);
};

module.exports = {
    BRAND_HEADER_FILL,
    BRAND_TITLE_COLOR,
    safeText,
    formatDatePK,
    formatDateTimePK,
    textCell,
    integerCell,
    currencyCell,
    dateCell,
    datetimeCell,
    createWorkbook,
    addSheet,
    workbookToBuffer,
    sendWorkbook
};
