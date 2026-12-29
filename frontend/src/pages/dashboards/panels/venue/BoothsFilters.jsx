import { LayoutGrid, Search, Table2 } from "lucide-react";

const STATUS_CHIPS = [
    { value: "", label: "All" },
    { value: "Available", label: "Available" },
    { value: "Booked", label: "Booked" },
    { value: "Blocked", label: "Blocked" }
];

const BoothsFilters = ({ filters, onFilterChange, hallOptions, counts, countsLoading, total, activeFilters, viewMode, onViewModeChange }) => {
    const chipCount = (value) => {
        if (countsLoading) return "...";
        if (!value) return counts?.total ?? total;
        return counts?.[value.toLowerCase()] ?? 0;
    };
    const clearFilters = () => onFilterChange?.({ search: "", hallId: "", status: "", page: 1 });

    return (
            <div className="card mb-4 p-3 sm:p-4">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                    <div className="relative min-w-0 flex-1 xl:max-w-xs">
                        <Search
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                            strokeWidth={1.75}
                            aria-hidden="true"
                        />
                        <input
                            type="search"
                            value={filters.search}
                            onChange={(event) =>
                                onFilterChange?.({ search: event.target.value })
                            }
                            aria-label="Search booths"
                            placeholder="Search booths..."
                            className="input pl-10"
                        />
                    </div>

                    <select
                        className="input xl:w-48"
                        aria-label="Filter by hall"
                        value={filters.hallId}
                        onChange={(event) =>
                            onFilterChange?.({ hallId: event.target.value })
                        }
                    >
                        <option value="">All halls</option>
                        {hallOptions.map((hall) => (
                            <option key={hall._id} value={hall._id}>
                                {hall.hallName || hall.hallCode}
                            </option>
                        ))}
                    </select>

                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <div className="thin-scroll -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5">
                            {STATUS_CHIPS.map((chip) => {
                                const active = filters.status === chip.value;
                                return (
                                    <button
                                        key={chip.value || "all"}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() =>
                                            onFilterChange?.({
                                                status: chip.value
                                            })
                                        }
                                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                            active
                                                ? "border-violet bg-violet text-white"
                                                : "border-line bg-white text-muted hover:bg-ice hover:text-royal"
                                        }`}
                                    >
                                        {chip.label}
                                        <span
                                            className={`min-w-[1.1rem] text-center tabular-nums ${
                                                active
                                                    ? "text-white/80"
                                                    : "text-subtle"
                                            }`}
                                        >
                                            {chipCount(chip.value)}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {activeFilters ? (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="text-xs font-semibold text-royal hover:underline"
                            >
                                Clear filters
                            </button>
                        ) : null}
                    </div>

                    <div className="flex items-center gap-2 self-start xl:ml-auto xl:self-auto">
                        <div
                            className="hidden rounded-full border border-line bg-white p-0.5 lg:inline-flex"
                            role="group"
                            aria-label="View mode"
                        >
                            <button
                                type="button"
                                aria-pressed={viewMode === "table"}
                                aria-label="Table view"
                                title="Table view"
                                onClick={() => onViewModeChange?.("table")}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                                    viewMode === "table"
                                        ? "bg-lavender text-royal"
                                        : "text-muted hover:bg-ice hover:text-royal"
                                }`}
                            >
                                <Table2
                                    className="h-4 w-4"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                aria-pressed={viewMode === "grid"}
                                aria-label="Grid view"
                                title="Grid view"
                                onClick={() => onViewModeChange?.("grid")}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                                    viewMode === "grid"
                                        ? "bg-lavender text-royal"
                                        : "text-muted hover:bg-ice hover:text-royal"
                                }`}
                            >
                                <LayoutGrid
                                    className="h-4 w-4"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
    );
};

export default BoothsFilters;
