import { api } from "../api/client";

const todayStamp = () => new Date().toISOString().slice(0, 10);

const filenameFromDisposition = (disposition) => {
    if (!disposition) return null;

    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    if (utf8?.[1]) {
        try {
            return decodeURIComponent(utf8[1].trim().replace(/^"|"$/g, ""));
        } catch {
            // Fall through to the plain filename parameter.
        }
    }

    const plain = /filename="?([^";]+)"?/i.exec(disposition);
    return plain?.[1]?.trim() || null;
};

export const downloadBlob = (blob, filename) => {
    const file = blob instanceof Blob ? blob : new Blob([blob]);
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
};

const readErrorMessage = async (error) => {
    let message = error?.message || "The export could not be generated.";
    const data = error?.data;

    if (typeof Blob !== "undefined" && data instanceof Blob) {
        try {
            const parsed = JSON.parse(await data.text());
            if (parsed?.message) message = parsed.message;
        } catch {
            // Keep the normalised axios message when the body is not JSON.
        }
    } else if (typeof data === "string") {
        try {
            const parsed = JSON.parse(data);
            if (parsed?.message) message = parsed.message;
        } catch {
            // Ignore non-JSON error bodies.
        }
    } else if (data?.message) {
        message = data.message;
    }

    return message;
};

/**
 * Requests a server-generated export (Excel `.xlsx` or CSV) so the download is
 * always produced from every record matching the current filters.
 */
export const exportViaEndpoint = async ({
    url,
    params = {},
    format = "xlsx",
    fallbackName = "eventsphere-export"
}) => {
    const query = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            query.set(key, String(value));
        }
    });
    query.set("format", format);

    const accept =
        format === "csv"
            ? "text/csv"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    try {
        const response = await api.get(`${url}?${query.toString()}`, {
            responseType: "blob",
            timeout: 120000,
            headers: { Accept: accept }
        });

        const rawDisposition =
            typeof response.headers?.get === "function"
                ? response.headers.get("content-disposition")
                : response.headers?.["content-disposition"];
        const filename =
            filenameFromDisposition(rawDisposition) ||
            `${fallbackName}-${todayStamp()}.${format === "csv" ? "csv" : "xlsx"}`;

        downloadBlob(response.data, filename);
        return filename;
    } catch (error) {
        throw new Error(await readErrorMessage(error));
    }
};
