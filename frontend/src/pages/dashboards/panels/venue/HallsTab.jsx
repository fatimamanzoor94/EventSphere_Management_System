import { Building2, Plus, Search, X } from "lucide-react";

import Button from "../../../../components/Button";
import { ErrorState } from "../../../../components/Ui";
import { friendlyError } from "../shared";
import HallCard from "./HallCard";
import { HallGridSkeleton, VenueEmpty } from "./VenuePrimitives";
import VenuePagination from "./VenuePagination";

const HALL_CHIPS = [
    { value: "", label: "All" },
    { value: "Active", label: "Active" },
    { value: "Inactive", label: "Inactive" }
];

const SORT_OPTIONS = [
    { value: "hallName:asc", label: "Name A–Z" },
    { value: "hallName:desc", label: "Name Z–A" },
    { value: "hallCode:asc", label: "Code A–Z" },
    { value: "hallCode:desc", label: "Code Z–A" },
    { value: "totalArea:desc", label: "Largest area" },
    { value: "totalArea:asc", label: "Smallest area" },
    { value: "maxBoothCapacity:desc", label: "Most capacity" },
    { value: "maxBoothCapacity:asc", label: "Least capacity" },
    { value: "status:asc", label: "Status" }
];

const HallsTab = ({
    halls = [],
    loading = false,
    error,
    onRetry,
    filters,
    onFilterChange,
    onLimit,
    onPage,
    pagination,
    hallStats,
    overviewLoading = false,
    canAddHall = true,
    onViewBooths,
    onEdit,
    onDelete
}) => {
    const total = Number(pagination?.total) || halls.length;
    const activeFilters = Boolean(filters.search || filters.status);
    const clearFilters = () =>
        onFilterChange?.({ search: "", status: "", page: 1 });
    const sortValue = `${filters.sortBy}:${filters.order}`;

    return (
        <div aria-busy={loading}>
            <div className="card mb-4 p-3 sm:p-4">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                    <div className="relative min-w-0 flex-1 xl:max-w-sm">
                        <Search
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                            strokeWidth={1.75}
                            aria-hidden="true"
                        />
                        <input
                            className="input pl-10"
                            placeholder="Name, code or description"
                            value={filters.search}
                            onChange={(event) =>
                                onFilterChange?.({ search: event.target.value })
                            }
                            aria-label="Search halls"
                        />
                    </div>

                    <div
                        className="thin-scroll -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5"
                        role="group"
                        aria-label="Filter halls by status"
                    >
                        {HALL_CHIPS.map((chip) => {
                            const active = filters.status === chip.value;
                            return (
                                <button
                                    key={chip.value || "all"}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() =>
                                        onFilterChange?.({ status: chip.value })
                                    }
                                    className={`inline-flex shrink-0 items-center rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                        active
                                            ? "border-transparent bg-grad-primary text-white shadow-pill"
                                            : "border-line bg-white text-muted hover:border-violet/40 hover:bg-ice hover:text-royal"
                                    }`}
                                >
                                    {chip.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
                        <label className="flex items-center gap-2 text-xs text-muted">
                            <span className="hidden sm:inline">Sort</span>
                            <select
                                className="pill-input !h-9 !py-0 !text-xs"
                                value={sortValue}
                                onChange={(event) => {
                                    const [sortBy, order] =
                                        event.target.value.split(":");
                                    onFilterChange?.({ sortBy, order });
                                }}
                                aria-label="Sort halls"
                            >
                                {SORT_OPTIONS.map((option) => (
                                    <option
                                        key={option.value}
                                        value={option.value}
                                    >
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        {activeFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="text-xs font-semibold text-royal hover:underline"
                            >
                                Clear filters
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <p className="sr-only" aria-live="polite">
                {loading
                    ? "Loading halls"
                    : `${total} ${total === 1 ? "hall" : "halls"} found`}
            </p>

            {loading && !halls.length ? (
                <HallGridSkeleton />
            ) : error ? (
                <div className="card">
                    <ErrorState message={friendlyError(error, "We could not load halls for this expo.")} onRetry={onRetry} />
                </div>
            ) : halls.length === 0 ? (
                total > 0 || activeFilters ? (
                    <VenueEmpty
                        icon={Search}
                        title="No halls match your filters"
                        description="Try a different search or status."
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
                        icon={Building2}
                        title="No halls yet"
                        description={canAddHall ? "Use the Add hall button above to create a hall, then add booths inside it." : "Create an expo first, then use Add hall above."}
                    />
                )
            ) : (
                <>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {halls.map((hall) => (
                            <HallCard
                                key={hall._id}
                                hall={hall}
                                stats={hallStats?.get?.(hall._id)}
                                overviewLoading={overviewLoading}
                                onViewBooths={() => onViewBooths?.(hall)}
                                onEdit={() => onEdit?.(hall)}
                                onDelete={() => onDelete?.(hall)}
                            />
                        ))}
                    </div>

                    <div className="card mt-4 overflow-hidden">
                        <VenuePagination
                            pagination={pagination}
                            limit={filters.limit}
                            onLimit={onLimit}
                            onPage={onPage}
                            itemLabel="halls"
                        />
                    </div>
                </>
            )}
        </div>
    );
};

export default HallsTab;
