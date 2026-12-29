export const HALL_STATUSES = ["Active","Inactive","Maintenance"];
export const BOOTH_FILTER_STATUSES = ["Available","Reserved","Blocked"];
export const QUICK_FACILITIES = ["Electricity","Wi-Fi","Display Table","Chairs","Banner Space","Storage","Lighting","Power Outlet"];
export const HALL_RULES = {
    nameMin: 3,
    nameMax: 60,
    codeMin: 2,
    codeMax: 12,
    descriptionMax: 300,
    areaMin: 0,
    areaMax: 1000000,
    capacityMin: 1,
    capacityMax: 1000
};
export const BOOTH_RULES = { numberMax: 20, nameMax: 80, descriptionMax: 500, priceMax: 9999999, facilitiesMax: 20 };


const defaults = {
    hallFilters: {
        search: "",
        status: "",
        page: 1,
        limit: 10,
        sortBy: "hallName",
        order: "asc"
    },
    boothFilters: {
        hallId: "",
        status: "",
        search: "",
        page: 1,
        limit: 10,
        sortBy: "boothNumber",
        order: "asc"
    }
};

const emptyHall = (expo = "") => ({
    expo,
    hallName: "",
    hallCode: "",
    description: "",
    totalArea: 1000,
    maxBoothCapacity: 20,
    status: "Active"
});

const emptyBooth = (hall = "") => ({
    hall,
    boothNumber: "",
    boothName: "",
    description: "",
    price: "",
    width: 3,
    length: 3,
    row: "A",
    column: "1",
    x: 80,
    y: 100,
    layoutWidth: 86,
    layoutHeight: 66,
    facilities: [],
    status: "Available",
    bulkStart: 1,
    bulkCount: 1,
    bulkPrefix: ""
});

const asText = (value) => String(value ?? "").trim();

const snapshot = (value) => JSON.parse(JSON.stringify(value));

const hallToForm = (hall) => ({
    expo: hall.expo?._id || hall.expo || "",
    hallName: hall.hallName || "",
    hallCode: hall.hallCode || "",
    description: hall.description || "",
    totalArea: hall.totalArea ?? "",
    maxBoothCapacity: hall.maxBoothCapacity ?? "",
    status: hall.status || "Active"
});

const boothToForm = (booth) => ({
    hall: booth.hall?._id || booth.hall || "",
    boothNumber: booth.boothNumber || "",
    boothName: booth.boothName || "",
    description: booth.description || "",
    price: booth.price ?? "",
    width: booth.size?.width ?? "",
    length: booth.size?.length ?? "",
    row: booth.location?.row || "A",
    column: booth.location?.column || "1",
    x: booth.position?.x ?? 80,
    y: booth.position?.y ?? 100,
    layoutWidth: booth.layout?.width ?? 86,
    layoutHeight: booth.layout?.height ?? 66,
    facilities: Array.isArray(booth.facilities) ? [...booth.facilities] : [],
    status: booth.status || "Available",
    bulkStart: 1,
    bulkCount: 1,
    bulkPrefix: ""
});

const suggestBoothNumber = (booths = []) => {
    const used = new Set(
        booths.map((booth) => String(booth.boothNumber || "").toUpperCase())
    );

    for (let number = 1; number <= 1000; number += 1) {
        if (!used.has(String(number))) return String(number);
    }

    return "";
};

const buildBulkItems = (form = {}) => {
    const start = Number.parseInt(form.bulkStart, 10) || 1;
    const count = Number.parseInt(form.bulkCount, 10) || 0;
    const prefix = asText(form.bulkPrefix).toUpperCase();
    const width = Number(form.layoutWidth) || 86;
    const height = Number(form.layoutHeight) || 66;
    const originX = Number(form.x) || 0;
    const originY = Number(form.y) || 0;

    return Array.from({ length: Math.max(0, Math.min(count, 50)) }, (_, index) => {
        const gridIndex = start - 1 + index;
        const rowIndex = Math.floor(gridIndex / 100);
        const column = (gridIndex % 100) + 1;
        const row = String.fromCharCode(65 + rowIndex);

        return {
            boothNumber: `${prefix}${start + index}`.toUpperCase(),
            boothName: form.boothName
                ? `${asText(form.boothName)} ${start + index}`
                : "",
            description: asText(form.description),
            price: Number(form.price),
            size: {
                width: Number(form.width),
                length: Number(form.length)
            },
            location: { row, column: String(column) },
            position: {
                x: originX + (index % 6) * (width + 12),
                y: originY + Math.floor(index / 6) * (height + 12)
            },
            layout: {
                width,
                height,
                shape: "rect"
            },
            facilities: form.facilities || [],
            status: form.status || "Available"
        };
    });
};

const listParams = (filters, expoId, { forExport = false } = {}) => {
    const params = {};

    if (expoId) params.expoId = expoId;
    if (filters.status) params.status = filters.status;
    if (filters.search) params.search = filters.search;
    if (filters.hallId) params.hallId = filters.hallId;

    if (forExport) {
        params.page = 1;
        params.limit = 50;
    } else {
        params.page = filters.page;
        params.limit = filters.limit;
        params.sortBy = filters.sortBy;
        params.order = filters.order;
    }

    return params;
};

const serverFieldMap = {
    "size.width": "width",
    "size.length": "length",
    "location.row": "row",
    "location.column": "column",
    "position.x": "x",
    "position.y": "y",
    "booths.*.boothNumber": "bulkCount",
    "booths.*.price": "price"
};


export { defaults, emptyHall, emptyBooth, asText, snapshot, hallToForm, boothToForm, suggestBoothNumber, buildBulkItems, listParams, serverFieldMap };
