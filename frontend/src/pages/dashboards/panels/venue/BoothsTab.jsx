import { Plus, Search, X } from "lucide-react";

import Button from "../../../../components/Button";
import { BOOTH_STATUS_META, ErrorState } from "../../../../components/Ui";
import { friendlyError } from "../shared";
import BoothCard from "./BoothCard";
import BoothsTable from "./BoothsTable";
import {
    BoothListSkeleton,
    SelectAllCheckbox,
    VenueEmpty
} from "./VenuePrimitives";
import VenuePagination from "./VenuePagination";
import BoothsFilters from "./BoothsFilters";
import BoothsBulkBar from "./BoothsBulkBar";

const STATUS_CHIPS = [
    { value: "", label: "All" },
    { value: "Available", label: "Available" },
    { value: "Booked", label: "Booked" },
    { value: "Blocked", label: "Blocked" }
];

const BoothsTab = ({
    booths = [],
    loading = false,
    error,
    onRetry,
    filters,
    onFilterChange,
    onSort,
    onLimit,
    onPage,
    pagination,
    hallOptions = [],
    showExpo = true,
    counts = {},
    countsLoading = false,
    canAddBooth = true,
    onEdit,
    onBlock,
    onDuplicate,
    onDelete,
    selectedIds,
    onToggleSelected,
    onToggleSelectAll,
    onClearSelection,
    onBulkAction,
    bulkBusy = false,
    viewMode = "table",
    onViewModeChange
}) => {
    const total = Number(pagination?.total) || Number(counts?.total) || 0;
    const activeFilters = Boolean(
        filters.search || filters.hallId || filters.status
    );
    const pageIds = booths.map((booth) => booth._id);
    const allSelected =
        pageIds.length > 0 && pageIds.every((id) => selectedIds?.has(id));
    const someSelected = pageIds.some((id) => selectedIds?.has(id));
    const selectedCount = selectedIds?.size || 0;

    const clearFilters = () =>
        onFilterChange?.({ search: "", hallId: "", status: "", page: 1 });

    const toggleSelectAll = () => onToggleSelectAll?.(pageIds);

    const chipCount = (value) => {
        if (countsLoading) return "…";
        if (!value) return counts?.total ?? total;
        return counts?.[value.toLowerCase()] ?? 0;
    };

    const renderCards = (items) =>
        items.map((booth) => (
            <BoothCard
                key={booth._id}
                booth={booth}
                selected={selectedIds?.has(booth._id)}
                onToggleSelected={onToggleSelected}
                showExpo={showExpo}
                onEdit={() => onEdit?.(booth)}
                onBlock={() => onBlock?.(booth)}
                onDuplicate={() => onDuplicate?.(booth)}
                onDelete={() => onDelete?.(booth)}
            />
        ));

    const selectAllBar = (
        <div className="card flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-muted">
                <SelectAllCheckbox
                    checked={allSelected}
                    indeterminate={someSelected && !allSelected}
                    onChange={toggleSelectAll}
                    label="Select all booths on this page"
                />
                Select all on page
            </label>
            <span className="text-xs tabular-nums text-muted">
                {booths.length} shown
            </span>
        </div>
    );

    return (
        <div aria-busy={loading}>
            <BoothsFilters filters={filters} onFilterChange={onFilterChange} hallOptions={hallOptions} counts={counts} countsLoading={countsLoading} total={total} activeFilters={activeFilters} viewMode={viewMode} onViewModeChange={onViewModeChange} />

            <p className="sr-only" aria-live="polite">
                {loading
                    ? "Loading booths"
                    : `${total} ${total === 1 ? "booth" : "booths"} found`}
            </p>

            {loading && !booths.length ? (
                <BoothListSkeleton />
            ) : error ? (
                <div className="card">
                    <ErrorState message={friendlyError(error, "We could not load booths for this expo.")} onRetry={onRetry} />
                </div>
            ) : booths.length === 0 ? (
                total > 0 || activeFilters ? (
                    <VenueEmpty
                        icon={Search}
                        title="No booths match your filters"
                        description="Try a different search, hall or status."
                        action={
                            <Button
                                variant="secondary"
                                icon={X}
                                onClick={clearFilters}
                            >
                                Clear filters
                            </Button>
                        }
                    />
                ) : (
                    <VenueEmpty
                        icon={Plus}
                        title="No booths yet"
                        description={canAddBooth ? "Use the Add booth button above to create the first booth in this expo." : "Create a hall first, then use Add booth above."}
                    />
                )
            ) : viewMode === "table" ? (
                <>
                    <div className="hidden md:block">
                        <BoothsTable
                            booths={booths}
                            showExpo={showExpo}
                            filters={filters}
                            onSort={onSort}
                            selectedIds={selectedIds}
                            onToggleSelected={onToggleSelected}
                            allSelected={allSelected}
                            someSelected={someSelected}
                            onToggleSelectAll={toggleSelectAll}
                            onEdit={onEdit}
                            onBlock={onBlock}
                            onDuplicate={onDuplicate}
                            onDelete={onDelete}
                            footer={
                                <VenuePagination
                                    pagination={pagination}
                                    limit={filters.limit}
                                    onLimit={onLimit}
                                    onPage={onPage}
                                    itemLabel="booths"
                                />
                            }
                        />
                    </div>

                    <div className="space-y-3 md:hidden">
                        {selectAllBar}
                        {renderCards(booths)}
                        <div className="card overflow-hidden">
                            <VenuePagination
                                pagination={pagination}
                                limit={filters.limit}
                                onLimit={onLimit}
                                onPage={onPage}
                                itemLabel="booths"
                            />
                        </div>
                    </div>
                </>
            ) : (
                <div className="space-y-3">
                    {selectAllBar}
                    <div
                        className="grid gap-3"
                        style={{
                            gridTemplateColumns:
                                "repeat(auto-fill, minmax(180px, 1fr))"
                        }}
                    >
                        {renderCards(booths)}
                    </div>
                    <div className="card overflow-hidden">
                        <VenuePagination
                            pagination={pagination}
                            limit={filters.limit}
                            onLimit={onLimit}
                            onPage={onPage}
                            itemLabel="booths"
                        />
                    </div>
                </div>
            )}

            <BoothsBulkBar selectedCount={selectedCount} bulkBusy={bulkBusy} onBulkAction={onBulkAction} onClearSelection={onClearSelection} />
        </div>
    );
};

export default BoothsTab;
