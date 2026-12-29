import {
    Building2,
    Info,
    Layers3,
    Store,
    Wallet
} from "lucide-react";

import { formatCurrency } from "../../../../utils/format";
import { KpiSkeleton } from "./VenuePrimitives";
import { clamp } from "./venueUtils";

const KpiCard = ({ icon: Icon, label, children, hint, labelAdornment }) => (
    <article className="card flex items-start gap-3 p-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-grad-primary text-white shadow-pill">
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-xs font-semibold text-slate-600">
                    {label}
                </p>
                {labelAdornment}
            </div>
            <div className="mt-1">{children}</div>
            {hint && <p className="mt-1 text-xs leading-snug text-muted">{hint}</p>}
        </div>
    </article>
);

const VenueKpis = ({
    totalHalls = 0,
    activeHalls = 0,
    inactiveHalls = 0,
    totalBooths = 0,
    plannedCapacity = 0,
    available = 0,
    booked = 0,
    blocked = 0,
    bookedRevenue = 0,
    totalValue = 0,
    loading = false
}) => {
    if (loading) return <KpiSkeleton compact />;

    const total = Math.max(0, Number(totalBooths) || 0);
    const bookedCount = Math.max(0, Number(booked) || 0);
    const availableCount = Math.max(0, Number(available) || 0);
    const blockedCount = Math.max(0, Number(blocked) || 0);
    const occupancy = total
        ? clamp(Math.round((bookedCount / total) * 100), 0, 100)
        : 0;

    const segment = (count) =>
        total > 0 ? `${clamp((count / total) * 100, 0, 100)}%` : "0%";

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
                icon={Building2}
                label="Halls"
                hint={`${activeHalls} active · ${inactiveHalls} inactive`}
            >
                <p className="text-xl font-extrabold leading-tight tabular-nums text-heading">
                    {(Number(totalHalls) || 0).toLocaleString()}
                </p>
            </KpiCard>

            <KpiCard
                icon={Store}
                label="Total booths"
                hint={`of ${(Number(plannedCapacity) || 0).toLocaleString()} planned capacity`}
            >
                <p className="text-xl font-extrabold leading-tight tabular-nums text-heading">
                    {total.toLocaleString()}
                </p>
            </KpiCard>

            <KpiCard
                icon={Layers3}
                label="Availability"
                hint={`${occupancy}% occupied`}
            >
                <div
                    className="flex h-2 overflow-hidden rounded-full bg-ice"
                    role="img"
                    aria-label={`${availableCount} available, ${bookedCount} booked, ${blockedCount} blocked`}
                >
                    <span
                        className="h-full bg-success"
                        style={{ width: segment(availableCount) }}
                    />
                    <span
                        className="h-full bg-violet"
                        style={{ width: segment(bookedCount) }}
                    />
                    <span
                        className="h-full bg-muted"
                        style={{ width: segment(blockedCount) }}
                    />
                </div>
                <p className="mt-1.5 text-[11px] font-medium tabular-nums text-muted">
                    {bookedCount} booked · {availableCount} available ·{" "}
                    {blockedCount} blocked
                </p>
            </KpiCard>

            <KpiCard
                icon={Wallet}
                label="Booked revenue"
                hint={`Potential value of all booths: ${formatCurrency(totalValue)}`}
                labelAdornment={
                    <span
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted hover:bg-ice"
                        title="Sum of booth prices for booths currently booked. This is booth pricing, not payment received."
                        aria-label="About booked revenue: sum of booth prices for booked booths, not payment received."
                        tabIndex={0}
                    >
                        <Info
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                        />
                    </span>
                }
            >
                <p className="text-xl font-extrabold leading-tight tabular-nums text-heading">
                    {formatCurrency(bookedRevenue)}
                </p>
            </KpiCard>
        </div>
    );
};

export default VenueKpis;
