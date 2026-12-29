import { CalendarDays, Plus, Search, X } from "lucide-react";

import Button from "../../../../components/Button";
import VenuePagination from "../venue/VenuePagination";
import { VenueEmpty } from "../venue/VenuePrimitives";
import SessionListCard from "./SessionListCard";
import SessionsTable from "./SessionsTable";
import { SessionTableSkeleton } from "./SessionsPrimitives";
import { SESSION_STATUSES } from "./sessionUtils";

const SessionsTab = ({
    sessions = [],
    totalSessions = 0,
    loading = false,
    filters,
    onFilterChange,
    onSort,
    onLimit,
    onPage,
    pagination,
    counts = {},
    locationOptions = [],
    dateOptions = [],
    canAddSession = false,
    canAddSpeaker = false,
    onAddSession,
    onAddSpeaker,
    onEdit,
    onDuplicate,
    onCancel,
    onDelete
}) => {
    const activeFilters = Boolean(
        filters.search || filters.status || filters.location || filters.date
    );

    const clearFilters = () =>
        onFilterChange?.({
            search: "",
            status: "",
            location: "",
            date: "",
            page: 1
        });

    const chips = [
        { value: "", label: "All" },
        ...SESSION_STATUSES.map((status) => ({
            value: status,
            label: status
        }))
    ];

    const chipCount = (value) => {
        if (!value) return Number(counts.all) || 0;
        return Number(counts[value]) || 0;
    };

    return (
        <div aria-busy={loading}>
            <div className="card mb-4 p-3 sm:p-4">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                    <div className="relative min-w-0 flex-1 xl:max-w-xs">
                        <Search
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                            strokeWidth={1.75}
                            aria-hidden="true"
                        />
                        <input
                            className="input pl-10"
                            placeholder="Title, speaker or hall"
                            value={filters.search}
                            onChange={(event) =>
                                onFilterChange?.({
                                    search: event.target.value
                                })
                            }
                            aria-label="Search sessions"
                        />
                    </div>

                    <select
                        className="input sm:max-w-[210px]"
                        value={filters.location}
                        onChange={(event) =>
                            onFilterChange?.({
                                location: event.target.value
                            })
                        }
                        aria-label="Filter sessions by hall"
                    >
                        <option value="">All halls</option>
                        {locationOptions.map((location) => (
                            <option key={location} value={location}>
                                {location}
                            </option>
                        ))}
                    </select>

                    <select
                        className="input sm:max-w-[210px]"
                        value={filters.date}
                        onChange={(event) =>
                            onFilterChange?.({ date: event.target.value })
                        }
                        aria-label="Filter sessions by date"
                    >
                        <option value="">All dates</option>
                        {dateOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>

                    <div
                        className="thin-scroll -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5"
                        role="group"
                        aria-label="Filter sessions by status"
                    >
                        {chips.map((chip) => {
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
                                            ? "border-transparent bg-grad-primary text-white shadow-pill"
                                            : "border-line bg-white text-muted hover:border-violet/40 hover:bg-ice hover:text-royal"
                                    }`}
                                >
                                    {chip.label}
                                    <span
                                        className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                                            active
                                                ? "bg-white/20 text-white"
                                                : "bg-bg-soft text-muted"
                                        }`}
                                    >
                                        {chipCount(chip.value)}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-2 xl:ml-auto">
                        {activeFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-royal hover:underline"
                            >
                                <X
                                    className="h-3.5 w-3.5"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                Clear filters
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <p className="sr-only" aria-live="polite">
                {loading
                    ? "Loading sessions"
                    : `${pagination?.total || 0} ${
                          pagination?.total === 1 ? "session" : "sessions"
                      } found`}
            </p>

            {loading && totalSessions === 0 ? (
                <SessionTableSkeleton />
            ) : totalSessions === 0 ? (
                <VenueEmpty
                    icon={CalendarDays}
                    title="No sessions scheduled yet"
                    description="Add your first session to build the agenda"
                    action={
                        <div className="flex flex-col items-center gap-2">
                            <div className="flex flex-wrap items-center justify-center gap-2">
                                <Button
                                    variant="primary"
                                    icon={Plus}
                                    onClick={onAddSession}
                                    disabled={!canAddSession}
                                    title={
                                        canAddSession
                                            ? "Add a session"
                                            : "Add a speaker before scheduling a session"
                                    }
                                >
                                    Add session
                                </Button>
                                {canAddSpeaker && !canAddSession && (
                                    <Button
                                        variant="secondary"
                                        onClick={onAddSpeaker}
                                    >
                                        Add speaker
                                    </Button>
                                )}
                            </div>
                            {!canAddSession && (
                                <p className="text-xs text-muted">
                                    A session needs a speaker. Add one to get
                                    started.
                                </p>
                            )}
                        </div>
                    }
                />
            ) : sessions.length === 0 ? (
                <VenueEmpty
                    icon={Search}
                    title="No sessions match your filters"
                    description="Try a different search, hall, date or status."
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
                <>
                    <div className="hidden md:block">
                        <SessionsTable
                            sessions={sessions}
                            filters={filters}
                            onSort={onSort}
                            onEdit={onEdit}
                            onDuplicate={onDuplicate}
                            onCancel={onCancel}
                            onDelete={onDelete}
                            footer={
                                <VenuePagination
                                    pagination={pagination}
                                    limit={filters.limit}
                                    onLimit={onLimit}
                                    onPage={onPage}
                                    itemLabel="sessions"
                                />
                            }
                        />
                    </div>

                    <div className="space-y-3 md:hidden">
                        {sessions.map((session) => (
                            <SessionListCard
                                key={session._id}
                                session={session}
                                onEdit={onEdit}
                                onDuplicate={onDuplicate}
                                onCancel={onCancel}
                                onDelete={onDelete}
                            />
                        ))}
                        <div className="card overflow-hidden">
                            <VenuePagination
                                pagination={pagination}
                                limit={filters.limit}
                                onLimit={onLimit}
                                onPage={onPage}
                                itemLabel="sessions"
                            />
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default SessionsTab;
