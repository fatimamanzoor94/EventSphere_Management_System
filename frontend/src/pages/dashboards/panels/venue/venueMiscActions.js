import { http } from "../../../../api/client";
import { exportViaEndpoint } from "../../../../utils/exportDownload";
import { isBlockedStatus, isBookedStatus } from "./venueUtils";
import { friendlyError } from "../shared";

export function createVenueMiscActions(ctx) {
    const { toast, expoId, view, updateView, setExpoId, setSearchParams, setHallFilters, setBoothFilters, boothFilters, hallFilters, booths, halls, allBooths, selectedBoothIds, clearSelection, removeFromSelection, refreshAll, setConfirmDialog, confirmDialog, confirming, setConfirming, bulkBusy, setBulkBusy, hallOptions, boothPagination, hallPagination, exporting, setExporting, refreshing, setRefreshing } = ctx;
    const confirmAction = async () => {
        if (!confirmDialog || confirmDialog.disabled || confirming) return;
        setConfirming(true);
        try {
            await confirmDialog.onConfirm();
            setConfirmDialog(null);
        } catch (error) {
            toast.error(friendlyError(error, "Could not complete this action. Please try again."));
        } finally {
            setConfirming(false);
        }
    };

    const setBoothStatus = async (booth, status) => {
        await http.put(`/booths/${booth._id}`, { status });
        toast.success(status === "Blocked" ? "Booth blocked." : "Booth unblocked.");
        removeFromSelection(booth._id);
        await refreshAll();
    };

    const requestToggleBlock = (booth) => {
        const blocked = isBlockedStatus(booth.status);

        if (blocked) {
            setBoothStatus(booth, "Available").catch((error) =>
                toast.error(friendlyError(error, "Could not unblock this booth. Please try again."))
            );
            return;
        }

        const booked = isBookedStatus(booth.status);
        setConfirmDialog({
            title: `Block booth ${booth.boothNumber}?`,
            message: `This booth will no longer be available for reservation requests.${
                booked
                    ? " It is currently booked, so existing reservations may be affected."
                    : ""
            }`,
            confirmLabel: "Block booth",
            onConfirm: async () => {
                await setBoothStatus(booth, "Blocked");
            }
        });
    };

    const runBulkStatus = async (items, status) => {
        setBulkBusy(true);
        try {
            const results = await Promise.allSettled(
                items.map((booth) =>
                    http.put(`/booths/${booth._id}`, { status })
                )
            );
            await refreshAll();
            clearSelection();

            const failed = results.filter(
                (result) => result.status === "rejected"
            ).length;
            const succeeded = results.length - failed;
            const action = status === "Blocked" ? "blocked" : "unblocked";

            if (succeeded > 0) {
                toast.success(
                    `${succeeded} ${succeeded === 1 ? "booth" : "booths"} ${action}.`
                );
            }
            if (failed > 0) {
                toast.error(
                    `${failed} ${failed === 1 ? "booth" : "booths"} could not be ${action}.`
                );
            }
        } finally {
            setBulkBusy(false);
        }
    };

    const requestBulkAction = (action) => {
        const items = booths.filter((booth) => selectedBoothIds.has(booth._id));
        if (!items.length) return;

        if (action === "unblock") {
            const blockedItems = items.filter((booth) =>
                isBlockedStatus(booth.status)
            );
            if (!blockedItems.length) {
                toast.error("Select at least one blocked booth to unblock.");
                return;
            }
            runBulkStatus(blockedItems, "Available").catch((error) =>
                toast.error(friendlyError(error, "Could not unblock the selected booths. Please try again."))
            );
            return;
        }

        if (action === "block") {
            const bookedCount = items.filter((booth) =>
                isBookedStatus(booth.status)
            ).length;

            setConfirmDialog({
                title: `Block ${items.length} ${
                    items.length === 1 ? "booth" : "booths"
                }?`,
                message: `The selected ${
                    items.length === 1 ? "booth" : "booths"
                } will no longer be available for reservation requests.${
                    bookedCount > 0
                        ? ` ${bookedCount} ${
                              bookedCount === 1 ? "is" : "are"
                          } currently booked, so existing reservations may be affected.`
                        : ""
                }`,
                confirmLabel: "Block selected",
                onConfirm: () => runBulkStatus(items, "Blocked")
            });
            return;
        }

        if (action === "delete") {
            const bookedCount = items.filter((booth) =>
                isBookedStatus(booth.status)
            ).length;

            setConfirmDialog({
                title: `Delete ${items.length} ${
                    items.length === 1 ? "booth" : "booths"
                }?`,
                message: `This cannot be undone.${
                    bookedCount > 0
                        ? ` ${bookedCount} selected ${
                              bookedCount === 1 ? "booth is" : "booths are"
                          } currently booked; existing reservations may be affected.`
                        : ""
                }`,
                confirmLabel: "Delete selected",
                danger: true,
                onConfirm: async () => {
                    setBulkBusy(true);
                    try {
                        const results = await Promise.allSettled(
                            items.map((booth) =>
                                http.delete(`/booths/${booth._id}`)
                            )
                        );
                        await refreshAll();
                        clearSelection();

                        const failed = results.filter(
                            (result) => result.status === "rejected"
                        ).length;
                        const succeeded = results.length - failed;

                        if (succeeded > 0) {
                            toast.success(
                                `${succeeded} ${
                                    succeeded === 1 ? "booth" : "booths"
                                } deleted.`
                            );
                        }
                        if (failed > 0) {
                            toast.error(
                                `${failed} ${
                                    failed === 1 ? "booth" : "booths"
                                } could not be deleted.`
                            );
                        }
                    } finally {
                        setBulkBusy(false);
                    }
                }
            });
        }
    };

    const updateHallFilter = (patch) => {
        setHallFilters((current) => ({
            ...current,
            ...patch,
            page: patch.page === undefined ? 1 : patch.page
        }));
    };

    const updateBoothFilter = (patch) => {
        setBoothFilters((current) => ({
            ...current,
            ...patch,
            page: patch.page === undefined ? 1 : patch.page
        }));
    };

    const toggleSort = (kind, field) => {
        const setter = kind === "hall" ? updateHallFilter : updateBoothFilter;
        const current = kind === "hall" ? hallFilters : boothFilters;

        setter({
            sortBy: field,
            order:
                current.sortBy === field && current.order === "asc"
                    ? "desc"
                    : "asc"
        });
    };

    const changeExpo = (value) => {
        clearSelection();
        setExpoId(value);
        updateHallFilter({ page: 1 });
        updateBoothFilter({ page: 1, hallId: "" });
        setSearchParams(
            (previous) => {
                const params = new URLSearchParams(previous);
                params.set("tab", "venue");
                if (value) params.set("expo", value);
                else params.delete("expo");
                return params;
            },
            { replace: false }
        );
    };

    const viewBoothsOfHall = (hall) => {
        setBoothFilters((current) => ({
            ...current,
            hallId: hall._id,
            search: "",
            status: "",
            page: 1
        }));
        updateView("booths");
    };

    const exportCsv = async (format = "xlsx") => {
        if (exporting) return;
        setExporting(true);
        try {
            const params = {};
            if (expoId) params.expoId = expoId;
            if (hallFilters?.status) params.hallStatus = hallFilters.status;
            if (hallFilters?.search?.trim()) params.hallSearch = hallFilters.search.trim();
            if (hallFilters?.sortBy) params.hallSortBy = hallFilters.sortBy;
            if (hallFilters?.order) params.hallOrder = hallFilters.order;
            if (boothFilters?.hallId) params.hallId = boothFilters.hallId;
            if (boothFilters?.status) params.boothStatus = boothFilters.status;
            if (boothFilters?.search?.trim()) params.boothSearch = boothFilters.search.trim();
            if (boothFilters?.sortBy) params.boothSortBy = boothFilters.sortBy;
            if (boothFilters?.order) params.boothOrder = boothFilters.order;

            await exportViaEndpoint({
                url: "/venue/export",
                params,
                format,
                fallbackName: `venue-export-${expoId || "all-expos"}`
            });
            toast.success(
                format === "csv"
                    ? "Venue exported as CSV."
                    : "Venue exported as Excel (.xlsx)."
            );
        } catch (error) {
            toast.error(friendlyError(error, "Could not export venue data."));
        } finally {
            setExporting(false);
        }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            await refreshAll();
            toast.success("Venue refreshed.");
        } finally {
            setRefreshing(false);
        }
    };

    return { confirmAction, requestToggleBlock, requestBulkAction, setBoothStatus, toggleSort, updateHallFilter, updateBoothFilter, changeExpo, viewBoothsOfHall, exportCsv, handleRefresh };
}
