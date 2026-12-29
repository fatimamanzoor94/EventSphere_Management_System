import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import { useExpoLiveUpdates } from "../../../../hooks/useExpoLiveUpdates";
import { useToast } from "../../../../context/ToastContext";
import { formatAreaPreview, formatPricePreview, useDebouncedValue } from "./venueUtils";
import { defaults, listParams, asText } from "./venueModel";
import { useVenueQueries } from "./useVenueQueries";
import { createVenueActions } from "./venueActions";

export function useOrganizerVenue() {
    const toast = useToast();
    const fieldRefs = useRef({});
    const [searchParams, setSearchParams] = useSearchParams();

    const [expoId, setExpoId] = useState(
        () => searchParams.get("expo") || ""
    );
    const [hallFilters, setHallFilters] = useState(defaults.hallFilters);
    const [boothFilters, setBoothFilters] = useState(defaults.boothFilters);
    const [hallModal, setHallModal] = useState(null);
    const [boothModal, setBoothModal] = useState(null);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [confirmDialog, setConfirmDialog] = useState(null);
    const [confirming, setConfirming] = useState(false);
    const [discardTarget, setDiscardTarget] = useState(null);
    const [exporting, setExporting] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [bulkBusy, setBulkBusy] = useState(false);
    const [selectedBoothIds, setSelectedBoothIds] = useState(() => new Set());
    const [boothViewMode, setBoothViewMode] = useState("table");

    const requestedView = searchParams.get("view");
    const view = requestedView === "halls" ? "halls" : "booths";

    const debouncedHallSearch = useDebouncedValue(hallFilters.search);
    const debouncedBoothSearch = useDebouncedValue(boothFilters.search);

    const hallQueryFilters = useMemo(
        () => ({
            search: debouncedHallSearch,
            status: hallFilters.status,
            page: hallFilters.page,
            limit: hallFilters.limit,
            sortBy: hallFilters.sortBy,
            order: hallFilters.order
        }),
        [
            debouncedHallSearch,
            hallFilters.status,
            hallFilters.page,
            hallFilters.limit,
            hallFilters.sortBy,
            hallFilters.order
        ]
    );

    const boothQueryFilters = useMemo(
        () => ({
            search: debouncedBoothSearch,
            hallId: boothFilters.hallId,
            status: boothFilters.status,
            page: boothFilters.page,
            limit: boothFilters.limit,
            sortBy: boothFilters.sortBy,
            order: boothFilters.order
        }),
        [
            debouncedBoothSearch,
            boothFilters.hallId,
            boothFilters.status,
            boothFilters.page,
            boothFilters.limit,
            boothFilters.sortBy,
            boothFilters.order
        ]
    );

    const q = useVenueQueries({ expoId, hallQueryFilters, boothQueryFilters, boothFilters, setSelectedBoothIds, searchParams, setSearchParams, view });
    const { exposQuery, expos, hallsQuery, boothsQuery, kpiHallsQuery, overviewQuery, halls, booths, hallPagination, boothPagination, hallSummary, hallOptions, allBooths, overview, refreshAll, clearSelection, removeFromSelection, toggleSelected, toggleSelectAll, totalHalls, activeHalls, kpiLoading, countsLoading } = q;

    useExpoLiveUpdates(expoId || undefined, {
        onBoothChanged: () => {
            refreshAll();
        },
        onFloorPlanChanged: () => {
            refreshAll();
        }
    });

    const updateView = (nextView, extra = {}) => {
        const params = new URLSearchParams(searchParams);
        params.set("view", nextView);
        Object.entries(extra).forEach(([k, v]) => { if (v) params.set(k, v); else params.delete(k); });
        setSearchParams(params);
    };
    const counts = {
        total: overview.total,
        available: overview.available,
        booked: overview.booked,
        blocked: overview.blocked
    };
    const inactiveHalls =
        hallSummary?.inactiveHalls ??
        halls.filter((hall) => hall.status === "Inactive").length;
    const plannedCapacity =
        hallSummary?.totalCapacity ??
        halls.reduce(
            (sum, hall) => sum + (Number(hall.maxBoothCapacity) || 0),
            0
        );
    const showExpo = !expoId;
    const addBoothDisabled = expos.length === 0 || hallOptions.length === 0;
    const addHallDisabled = expos.length === 0;
    const actions = createVenueActions({
        toast, fieldRefs, expoId, view, updateView, setExpoId, setSearchParams, hallModal, setHallModal, boothModal, setBoothModal, errors, setErrors, saving, setSaving,
        confirmDialog, setConfirmDialog, confirming, setConfirming, discardTarget, setDiscardTarget, exporting, setExporting, refreshing, setRefreshing,
        bulkBusy, setBulkBusy, selectedBoothIds, setSelectedBoothIds, hallFilters, setHallFilters, boothFilters, setBoothFilters,
        halls, booths, hallOptions, allBooths, refreshAll, clearSelection, removeFromSelection, boothViewMode, counts, totalHalls, activeHalls,
        boothPagination, hallPagination, expos, overview, hallSummary, overviewQuery
    });
    const { openHallCreate, openHallEdit, openBoothCreate, openBoothEdit, fieldProps, setHallField, setBoothField, toggleFacility, removeFacility, isDirty, requestClose, confirmDiscard, bulkItems, saveHall, saveBooth, requestDeleteHall, requestDeleteBooth, confirmAction, requestToggleBlock, requestBulkAction, setBoothStatus, toggleSort, updateHallFilter, updateBoothFilter, changeExpo, viewBoothsOfHall, exportCsv, handleRefresh } = actions;

    return { expos, expoId, changeExpo, exposQuery, openBoothCreate, openHallCreate, addBoothDisabled, addHallDisabled, exportCsv, exporting, handleRefresh, refreshing, view, updateView, overview, overviewQuery, totalHalls, activeHalls, inactiveHalls, plannedCapacity, showExpo, kpiLoading, countsLoading, hallFilters, updateHallFilter, halls, hallPagination, hallsQuery, saving, openHallEdit, requestDeleteHall, viewBoothsOfHall, boothFilters, updateBoothFilter, hallOptions, booths, selectedBoothIds, boothViewMode, setBoothViewMode, boothPagination, boothsQuery, clearSelection, requestBulkAction, setBoothStatus, bulkBusy, toggleSort, toggleSelectAll, toggleSelected, openBoothEdit, requestDeleteBooth, requestToggleBlock, asText, formatAreaPreview, formatPricePreview, hallModal, boothModal, errors, requestClose, saveHall, saveBooth, fieldProps, setHallField, setBoothField, bulkItems, toggleFacility, removeFacility, confirmDialog, confirming, setConfirmDialog, confirmAction, discardTarget, setDiscardTarget, confirmDiscard };
}
