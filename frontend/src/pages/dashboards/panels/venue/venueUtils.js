import { useEffect, useState } from "react";

/* Shared helpers for the organizer venue workspace. */

export const BOOKED_STATUSES = ["Booked", "Reserved", "Assigned", "Occupied"];
export const BLOCKED_STATUSES = ["Blocked", "Unavailable"];

export const isBlockedStatus = (status) =>
    BLOCKED_STATUSES.includes(status);

export const isBookedStatus = (status) => BOOKED_STATUSES.includes(status);

export const boothTone = (status) => {
    if (status === "Available") return "available";
    if (isBookedStatus(status)) return "booked";
    return "blocked";
};

export const statusBarClass = (status) => {
    const tone = boothTone(status);
    if (tone === "available") return "bg-success";
    if (tone === "booked") return "bg-violet";
    return "bg-muted";
};

export const areaLabel = (booth) => {
    const direct = Number(booth?.area);
    if (booth?.area != null && Number.isFinite(direct)) return `${direct} m²`;

    const width = Number(booth?.size?.width);
    const length = Number(booth?.size?.length);
    return Number.isFinite(width) && Number.isFinite(length)
        ? `${width * length} m²`
        : "—";
};

export const countLabel = (count, singular, plural = `${singular}s`) =>
    `${count} ${count === 1 ? singular : plural}`;

export const locationLabel = (booth) => {
    const row = booth?.location?.row;
    const column = booth?.location?.column;
    if (!row && !column) return "—";
    return `Row ${row || "—"} · Col ${column || "—"}`;
};

export const useDebouncedValue = (value, delay = 300) => {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(value), delay);
        return () => window.clearTimeout(timer);
    }, [value, delay]);

    return debounced;
};

export const pageRange = (pagination, limit) => {
    const total = Number(pagination?.total) || 0;
    const currentPage = Number(pagination?.currentPage) || 1;
    const pageSize = Number(limit) || 10;

    if (total === 0) return { from: 0, to: 0, total };

    return {
        from: (currentPage - 1) * pageSize + 1,
        to: Math.min(currentPage * pageSize, total),
        total
    };
};

export const pageNumbers = (currentPage, totalPages) => {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages = new Set([1, totalPages, currentPage]);
    if (currentPage - 1 > 1) pages.add(currentPage - 1);
    if (currentPage + 1 < totalPages) pages.add(currentPage + 1);

    const sorted = [...pages].sort((a, b) => a - b);
    const result = [];

    sorted.forEach((page, index) => {
        if (index > 0 && page - sorted[index - 1] > 1) result.push("ellipsis");
        result.push(page);
    });

    return result;
};

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));


export const firstErrorKey = (errors = {}) => Object.keys(errors)[0] || null;
export const buildVenueCsv = (rows, columns) => {
  const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  return [columns.map((c) => esc(c.label)).join(','), ...rows.map((r) => columns.map((c) => esc(typeof c.value === 'function' ? c.value(r) : r[c.value])).join(','))].join('\n');
};
export const downloadCsv = (name, csv) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };
export const hallChips = () => [];
export const makeFacilities = (v) => Array.isArray(v) ? v : String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
export const normalizeFacilities = (v) => makeFacilities(v);
export const parseFacilitiesText = (v) => makeFacilities(v);
export const suggestNextBoothNumber = (booths = []) => {
  const nums = booths.map((b) => Number(String(b.boothNumber || '').replace(/\D/g,''))).filter((n)=>Number.isFinite(n)&&n>0);
  const next = (nums.length ? Math.max(...nums) : 0) + 1; return String(next);
};
export const toBulkItems = (form) => [];
export const formatAreaPreview = (w,l) => { const a = Number(w)*Number(l); return Number.isFinite(a) && a>0 ? a + ' sq m' : '—'; };
export const formatPricePreview = (v) => { const n = Number(v); return Number.isFinite(n) && n>0 ? 'PKR ' + n.toLocaleString() : '—'; };
export const validateHall = (form) => { const e={}; if(!String(form.hallName||'').trim()) e.hallName='Hall name is required.'; if(!String(form.hallCode||'').trim()) e.hallCode='Hall code is required.'; if(!form.totalArea || Number(form.totalArea)<=0) e.totalArea='Total area must be greater than 0.'; if(!form.maxBoothCapacity || Number(form.maxBoothCapacity)<=0) e.maxBoothCapacity='Max booth capacity is required.'; return e; };
export const validateBooth = (form) => { const e={}; if(!form.hall) e.hall='Hall is required.'; if(!String(form.boothNumber||'').trim()) e.boothNumber='Booth number is required.'; if(form.price===''||form.price==null||Number(form.price)<=0) e.price='Price is required.'; if(!form.width || Number(form.width)<=0) e.width='Width is required.'; if(!form.length || Number(form.length)<=0) e.length='Length is required.'; return e; };
export const validateBulkBooth = (form) => { const e=validateBooth(form); const c=Number(form.bulkCount); if(!c||c<1) e.bulkCount='Count must be at least 1.'; if(c>50) e.bulkCount='Count cannot exceed 50.'; return e; };
