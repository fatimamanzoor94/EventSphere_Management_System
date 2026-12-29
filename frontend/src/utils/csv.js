const escapeCell = (value) => {
    let text = value == null ? "" : String(value);
    // Prevent CSV formula injection in spreadsheet apps.
    if (/^[=+\-@\t]/.test(text)) text = `'${text}`;
    if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
};

export const downloadCsv = (filename, headers, rows) => {
    const lines = [headers.map(escapeCell).join(",")];
    rows.forEach((row) => {
        lines.push(headers.map((header) => escapeCell(row[header])).join(","));
    });

    // BOM helps Excel open UTF-8 correctly.
    const blob = new Blob(["\uFEFF", lines.join("\n")], {
        type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};
