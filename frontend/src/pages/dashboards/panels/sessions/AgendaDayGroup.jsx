import { CalendarDays } from "lucide-react";

import { formatTime } from "../../../../utils/format";
import SessionTimelineCard from "./SessionTimelineCard";

const AgendaDayGroup = ({
    group,
    overlapMap,
    onEdit,
    onDuplicate,
    onCancel,
    onDelete
}) => (
    <section className="card p-4 sm:p-5" aria-label={group.label}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lavender text-violet">
                    <CalendarDays
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                    />
                </span>
                <div className="min-w-0">
                    <h3
                        className="truncate text-sm font-bold text-heading"
                        title={group.label}
                    >
                        {group.label}
                    </h3>
                    <p className="text-xs text-muted">
                        {group.sessions.length}{" "}
                        {group.sessions.length === 1 ? "session" : "sessions"}
                    </p>
                </div>
            </div>
            <span className="rounded-full bg-ice px-2.5 py-1 text-[11px] font-semibold tabular-nums text-deep-blue">
                {group.sessions.length}{" "}
                {group.sessions.length === 1 ? "session" : "sessions"}
            </span>
        </header>

        <ol className="mt-4 space-y-4">
            {group.sessions.map((session, index) => {
                const isLast = index === group.sessions.length - 1;
                return (
                    <li
                        key={session._id}
                        className="relative grid grid-cols-[62px_minmax(0,1fr)] gap-2 sm:grid-cols-[92px_minmax(0,1fr)] sm:gap-4"
                    >
                        <div className="pt-3.5 text-right sm:pt-4">
                            <p className="text-xs font-bold tabular-nums text-heading sm:text-sm">
                                {formatTime(session.startTime)}
                            </p>
                            <p className="text-[11px] tabular-nums text-muted">
                                {formatTime(session.endTime)}
                            </p>
                        </div>

                        <div className="relative pl-5 sm:pl-6">
                            {!isLast && (
                                <span
                                    className="absolute bottom-[-1rem] left-[4px] top-7 w-px bg-line"
                                    aria-hidden="true"
                                />
                            )}
                            <span
                                className="absolute left-0 top-6 h-2.5 w-2.5 rounded-full bg-grad-primary ring-4 ring-white"
                                aria-hidden="true"
                            />
                            <SessionTimelineCard
                                session={session}
                                overlaps={overlapMap.get(session._id) || []}
                                onEdit={() => onEdit?.(session)}
                                onDuplicate={() => onDuplicate?.(session)}
                                onCancel={() => onCancel?.(session)}
                                onDelete={() => onDelete?.(session)}
                            />
                        </div>
                    </li>
                );
            })}
        </ol>
    </section>
);

export default AgendaDayGroup;
