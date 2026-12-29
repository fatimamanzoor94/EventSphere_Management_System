import { CalendarDays, Plus, Mic2 } from "lucide-react";

import Button from "../../../../components/Button";
import { VenueEmpty } from "../venue/VenuePrimitives";
import AgendaDayGroup from "./AgendaDayGroup";
import { AgendaSkeleton } from "./SessionsPrimitives";

const dayChipClass = (active) =>
    `inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
        active
            ? "border-transparent bg-grad-primary text-white shadow-pill"
            : "border-line bg-white text-muted hover:border-violet/40 hover:bg-ice hover:text-royal"
    }`;

const AgendaTab = ({
    groups = [],
    sessionsCount = 0,
    loading = false,
    agendaDay = "all",
    onAgendaDayChange,
    overlapMap,
    canAddSession = false,
    canAddSpeaker = false,
    onAddSession,
    onAddSpeaker,
    onEdit,
    onDuplicate,
    onCancel,
    onDelete
}) => {
    if (loading && sessionsCount === 0) return <AgendaSkeleton />;

    if (sessionsCount === 0) {
        return (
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
                                    icon={Mic2}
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
        );
    }

    const selectedKey = groups.some((group) => group.key === agendaDay)
        ? agendaDay
        : "all";
    const visibleGroups =
        selectedKey === "all"
            ? groups
            : groups.filter((group) => group.key === selectedKey);

    return (
        <div aria-busy={loading}>
            <p className="sr-only" aria-live="polite">
                {sessionsCount}{" "}
                {sessionsCount === 1 ? "session" : "sessions"} on the agenda
            </p>

            {groups.length > 1 && (
                <div
                    className="thin-scroll -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 py-0.5"
                    role="group"
                    aria-label="Filter agenda by day"
                >
                    <button
                        type="button"
                        aria-pressed={selectedKey === "all"}
                        onClick={() => onAgendaDayChange?.("all")}
                        className={dayChipClass(selectedKey === "all")}
                    >
                        All days
                        <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                                selectedKey === "all"
                                    ? "bg-white/20 text-white"
                                    : "bg-bg-soft text-muted"
                            }`}
                        >
                            {sessionsCount}
                        </span>
                    </button>
                    {groups.map((group) => {
                        const active = selectedKey === group.key;
                        return (
                            <button
                                key={group.key}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onAgendaDayChange?.(group.key)}
                                className={dayChipClass(active)}
                                title={group.label}
                            >
                                {group.shortLabel}
                                <span
                                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                                        active
                                            ? "bg-white/20 text-white"
                                            : "bg-bg-soft text-muted"
                                    }`}
                                >
                                    {group.sessions.length}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            <div
                className={`space-y-4 ${loading ? "opacity-60" : ""}`}
                aria-live="polite"
            >
                {visibleGroups.map((group) => (
                    <AgendaDayGroup
                        key={group.key}
                        group={group}
                        overlapMap={overlapMap}
                        onEdit={onEdit}
                        onDuplicate={onDuplicate}
                        onCancel={onCancel}
                        onDelete={onDelete}
                    />
                ))}
            </div>
        </div>
    );
};

export default AgendaTab;
