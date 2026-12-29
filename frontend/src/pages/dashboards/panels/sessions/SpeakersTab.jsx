import { Mic2, Plus, Search, X } from "lucide-react";

import Button from "../../../../components/Button";
import { VenueEmpty } from "../venue/VenuePrimitives";
import SpeakerCard from "./SpeakerCard";
import { SpeakerGridSkeleton } from "./SessionsPrimitives";

const chipClass = (active) =>
    `inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
        active
            ? "border-transparent bg-grad-primary text-white shadow-pill"
            : "border-line bg-white text-muted hover:border-violet/40 hover:bg-ice hover:text-royal"
    }`;

const SpeakersTab = ({
    speakers = [],
    totalSpeakers = 0,
    loading = false,
    filters,
    onFilterChange,
    counts = {},
    linkedSessionMap,
    canAddSpeaker = false,
    onAddSpeaker,
    onEdit,
    onDelete,
    onViewSessions
}) => {
    const clearFilters = () =>
        onFilterChange?.({ search: "", status: "" });

    const chips = [
        { value: "", label: "All" },
        { value: "Active", label: "Active" },
        { value: "Inactive", label: "Inactive" }
    ];

    return (
        <div aria-busy={loading}>
            <div className="card mb-4 p-3 sm:p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="relative min-w-0 flex-1 lg:max-w-sm">
                        <Search
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                            strokeWidth={1.75}
                            aria-hidden="true"
                        />
                        <input
                            className="input pl-10"
                            placeholder="Name, role, organization or expertise"
                            value={filters.search}
                            onChange={(event) =>
                                onFilterChange?.({
                                    search: event.target.value
                                })
                            }
                            aria-label="Search speakers"
                        />
                    </div>

                    <div
                        className="thin-scroll -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5"
                        role="group"
                        aria-label="Filter speakers by status"
                    >
                        {chips.map((chip) => {
                            const active = filters.status === chip.value;
                            const count = chip.value
                                ? Number(counts[chip.value]) || 0
                                : Number(counts.all) || 0;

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
                                    className={chipClass(active)}
                                >
                                    {chip.label}
                                    <span
                                        className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                                            active
                                                ? "bg-white/20 text-white"
                                                : "bg-bg-soft text-muted"
                                        }`}
                                    >
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
                        {(filters.search || filters.status) && (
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
                        <Button
                            variant="secondary"
                            size="sm"
                            icon={Plus}
                            onClick={onAddSpeaker}
                            disabled={!canAddSpeaker}
                            title={
                                canAddSpeaker
                                    ? "Add a speaker"
                                    : "Select an expo first"
                            }
                        >
                            Add speaker
                        </Button>
                    </div>
                </div>
            </div>

            <p className="sr-only" aria-live="polite">
                {loading
                    ? "Loading speakers"
                    : `${speakers.length} ${
                          speakers.length === 1 ? "speaker" : "speakers"
                      } shown`}
            </p>

            {loading && totalSpeakers === 0 ? (
                <SpeakerGridSkeleton />
            ) : totalSpeakers === 0 ? (
                <VenueEmpty
                    icon={Mic2}
                    title="No speakers yet"
                    description="Add the people presenting at your expo, then build sessions around them."
                    action={
                        <Button
                            variant="primary"
                            icon={Plus}
                            onClick={onAddSpeaker}
                            disabled={!canAddSpeaker}
                            title={
                                canAddSpeaker
                                    ? "Add a speaker"
                                    : "Select an expo first"
                            }
                        >
                            Add speaker
                        </Button>
                    }
                />
            ) : speakers.length === 0 ? (
                <VenueEmpty
                    icon={Search}
                    title="No speakers match your filters"
                    description="Try a different name, role, organization, expertise or status."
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
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {speakers.map((speaker) => (
                        <SpeakerCard
                            key={speaker._id}
                            speaker={speaker}
                            linkedSessions={
                                linkedSessionMap.get(String(speaker._id)) || []
                            }
                            onEdit={() => onEdit?.(speaker)}
                            onDelete={() => onDelete?.(speaker)}
                            onViewSessions={onViewSessions}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export default SpeakersTab;
