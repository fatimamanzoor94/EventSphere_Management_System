import {
    CalendarDays,
    Gauge,
    Info,
    TicketCheck,
    Users
} from "lucide-react";

import { KpiSkeleton } from "../venue/VenuePrimitives";
import {
    computeSessionKpis,
    sessionStatusCounts,
    speakerStatusCounts,
    speakerStatusSummary,
    sessionStatusSummary
} from "./sessionUtils";

const KpiCard = ({ icon: Icon, label, children, hint, labelAdornment }) => (
    <article className="card flex min-h-[176px] flex-col p-5">
        <div className="flex items-start justify-between gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-grad-primary text-white shadow-pill">
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            {labelAdornment}
        </div>
        <div className="mt-4 flex flex-1 flex-col">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-600">
                {label}
            </p>
            <div className="mt-1">{children}</div>
            {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
        </div>
    </article>
);

const SessionsKpis = ({
    sessions = [],
    speakers = [],
    loading = false
}) => {
    if (loading) return <KpiSkeleton />;

    const kpis = computeSessionKpis(sessions);
    const statusCounts = sessionStatusCounts(sessions);
    const speakerCounts = speakerStatusCounts(speakers);
    const hasCapacity = kpis.totalCapacity > 0;

    return (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
                icon={Users}
                label="Speakers"
                hint={speakerStatusSummary(speakerCounts)}
            >
                <p className="text-2xl font-extrabold tabular-nums text-heading">
                    {speakers.length.toLocaleString()}
                </p>
            </KpiCard>

            <KpiCard
                icon={CalendarDays}
                label="Sessions"
                hint={sessionStatusSummary(statusCounts)}
            >
                <p className="text-2xl font-extrabold tabular-nums text-heading">
                    {sessions.length.toLocaleString()}
                </p>
            </KpiCard>

            <KpiCard
                icon={TicketCheck}
                label="Registrations"
                hint={
                    sessions.length
                        ? "Across all sessions"
                        : "No registrations yet"
                }
            >
                <p className="text-2xl font-extrabold tabular-nums text-heading">
                    {kpis.registrations.toLocaleString()}
                </p>
            </KpiCard>

            <KpiCard
                icon={Gauge}
                label="Seat fill"
                hint={
                    hasCapacity
                        ? `${kpis.registrations.toLocaleString()} of ${kpis.totalCapacity.toLocaleString()} seats filled`
                        : sessions.length
                          ? "Avg. registrations per session"
                          : "No sessions scheduled yet"
                }
                labelAdornment={
                    <span
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-ice"
                        title="Registrations divided by total session capacity. Session registrations count attendees currently registered or attended."
                        aria-label="About seat fill: total registrations divided by total session capacity."
                        tabIndex={0}
                    >
                        <Info
                            className="h-4 w-4"
                            strokeWidth={1.75}
                            aria-hidden="true"
                        />
                    </span>
                }
            >
                <p className="text-2xl font-extrabold tabular-nums text-heading">
                    {hasCapacity
                        ? `${kpis.seatFill}%`
                        : kpis.average.toLocaleString()}
                </p>
                {hasCapacity && (
                    <div
                        className="mt-2 h-2 overflow-hidden rounded-full bg-bg-soft"
                        role="progressbar"
                        aria-label="Seat fill across all sessions"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={kpis.seatFill}
                    >
                        <div
                            className="h-full rounded-full bg-grad-primary transition-[width] duration-300"
                            style={{ width: `${kpis.seatFill}%` }}
                        />
                    </div>
                )}
            </KpiCard>
        </div>
    );
};

export default SessionsKpis;
