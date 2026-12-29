import { useCallback, useEffect, useMemo } from "react";
import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import { listParams } from "./venueModel";
import { isBlockedStatus, isBookedStatus } from "./venueUtils";

export function useVenueQueries({ expoId, hallQueryFilters, boothQueryFilters, boothFilters, setSelectedBoothIds, searchParams, setSearchParams, view }) {
    const exposQuery = useAsync(() => http.get("/expos/my-expos"), []);
    const expos = exposQuery.data?.expos || [];

    const hallsQuery = useAsync(
        () => http.get("/halls", { params: listParams(hallQueryFilters, expoId) }),
        [expoId, hallQueryFilters]
    );
    const boothsQuery = useAsync(
        () => http.get("/booths", { params: listParams(boothQueryFilters, expoId) }),
        [expoId, boothQueryFilters]
    );

    // KPI + per-hall breakdown. These requests deliberately ignore the tab
    // filters so the headline numbers stay stable while searching or sorting.
    const kpiHallsQuery = useAsync(async () => {
        const items = [];
        let summary = {};
        let page = 1;
        let totalPages = 1;

        do {
            const response = await http.get("/halls", {
                params: {
                    ...(expoId ? { expoId } : {}),
                    page,
                    limit: 50,
                    sortBy: "hallName",
                    order: "asc"
                }
            });
            const payload = response.data || {};
            if (page === 1) summary = payload.summary || {};
            items.push(...(payload.items || []));
            totalPages = payload.pagination?.totalPages || 1;
            page += 1;
        } while (page <= totalPages);

        return { items, summary };
    }, [expoId]);

    const overviewQuery = useAsync(async () => {
        const items = [];
        let page = 1;
        let totalPages = 1;

        do {
            const response = await http.get("/booths", {
                params: {
                    ...(expoId ? { expoId } : {}),
                    page,
                    limit: 50,
                    sortBy: "boothNumber",
                    order: "asc"
                }
            });
            const payload = response.data || {};
            items.push(...(payload.items || []));
            totalPages = payload.pagination?.totalPages || 1;
            page += 1;
        } while (page <= totalPages);

        return items;
    }, [expoId]);

    const halls = hallsQuery.data?.data?.items || hallsQuery.data?.halls || [];
    const booths = boothsQuery.data?.data?.items || boothsQuery.data?.booths || [];
    const hallPagination =
        hallsQuery.data?.data?.pagination || { currentPage: 1, totalPages: 1 };
    const boothPagination =
        boothsQuery.data?.data?.pagination || { currentPage: 1, totalPages: 1 };
    const hallSummary = kpiHallsQuery.data?.summary || {};
    const kpiHallItems = kpiHallsQuery.data?.items || [];
    const totalHalls = hallSummary?.totalHalls ?? kpiHallItems.length;
    const activeHalls =
        hallSummary?.activeHalls ??
        kpiHallItems.filter((hall) => hall.status === "Active").length;
    const kpiLoading =
        (kpiHallsQuery.loading && !kpiHallsQuery.data) ||
        (overviewQuery.loading && !overviewQuery.data);
    const countsLoading = overviewQuery.loading && !overviewQuery.data;
    const hallOptions = kpiHallItems.length ? kpiHallItems : halls;
    const allBooths = overviewQuery.data || [];

    const overview = useMemo(() => {
        const byHall = new Map();
        let available = 0;
        let booked = 0;
        let blocked = 0;
        let totalValue = 0;
        let bookedRevenue = 0;

        allBooths.forEach((booth) => {
            const price = Number(booth.price) || 0;
            const hallId = String(booth.hall?._id || booth.hall || "");
            totalValue += price;

            if (hallId) {
                const current =
                    byHall.get(hallId) || {
                        total: 0,
                        available: 0,
                        booked: 0,
                        blocked: 0
                    };
                current.total += 1;
                if (booth.status === "Available") current.available += 1;
                else if (isBookedStatus(booth.status)) current.booked += 1;
                else if (isBlockedStatus(booth.status)) current.blocked += 1;
                byHall.set(hallId, current);
            }

            if (booth.status === "Available") {
                available += 1;
            } else if (isBookedStatus(booth.status)) {
                booked += 1;
                bookedRevenue += price;
            } else if (isBlockedStatus(booth.status)) {
                blocked += 1;
            }
        });

        return {
            total: allBooths.length,
            available,
            booked,
            blocked,
            totalValue,
            bookedRevenue,
            byHall
        };
    }, [allBooths]);

    const refreshAll = useCallback(async () => {
        await Promise.allSettled([
            hallsQuery.run(),
            boothsQuery.run(),
            kpiHallsQuery.run(),
            overviewQuery.run()
        ]);
    }, [
        hallsQuery.run,
        boothsQuery.run,
        kpiHallsQuery.run,
        overviewQuery.run
    ]);

    const clearSelection = useCallback(() => {
        setSelectedBoothIds(new Set());
    }, [setSelectedBoothIds]);

    const removeFromSelection = useCallback((id) => {
        setSelectedBoothIds((current) => {
            if (!current.has(id)) return current;
            const next = new Set(current);
            next.delete(id);
            return next;
        });
    }, [setSelectedBoothIds]);

    const toggleSelected = useCallback((id) => {
        setSelectedBoothIds((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, [setSelectedBoothIds]);

    const toggleSelectAll = useCallback((pageIds = []) => {
        setSelectedBoothIds((current) => {
            const next = new Set(current);
            const allSelected =
                pageIds.length > 0 && pageIds.every((id) => next.has(id));
            pageIds.forEach((id) => {
                if (allSelected) next.delete(id);
                else next.add(id);
            });
            return next;
        });
    }, [setSelectedBoothIds]);

    return { exposQuery, expos, hallsQuery, boothsQuery, kpiHallsQuery, overviewQuery, halls, booths, hallPagination, boothPagination, hallSummary, hallOptions, allBooths, overview, refreshAll, clearSelection, removeFromSelection, toggleSelected, toggleSelectAll, totalHalls, activeHalls, kpiLoading, countsLoading };
}
