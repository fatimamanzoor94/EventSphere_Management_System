import { Eye, Pencil, Trash2 } from "lucide-react";

import Button from "../../../../components/Button";
import { RowActionsMenu } from "../admin/AdminUi";
import StatusPill from "./StatusPill";
import { clamp } from "./venueUtils";

const HallCard = ({
    hall,
    stats,
    overviewLoading = false,
    onViewBooths,
    onEdit,
    onDelete
}) => {
    const created = Number(stats?.total ?? hall?.boothCount ?? 0);
    const capacity = Number(hall?.maxBoothCapacity) || 0;
    const utilization = capacity
        ? clamp(Math.round((created / capacity) * 100), 0, 100)
        : 0;
    const progressMax = Math.max(capacity, created, 1);
    const counts = [
        { key: "available", label: "Available", tone: "bg-success" },
        { key: "booked", label: "Booked", tone: "bg-violet" },
        { key: "blocked", label: "Blocked", tone: "bg-muted" }
    ];

    return (
        <article className="card card-hover flex h-full flex-col p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                        <h3
                            className="truncate text-base font-bold text-heading"
                            title={hall.hallName}
                        >
                            {hall.hallName}
                        </h3>
                        <span
                            className="shrink-0 rounded bg-ice px-1.5 py-0.5 font-mono text-[10px] font-semibold text-deep-blue"
                            title={`Hall code ${hall.hallCode}`}
                        >
                            {hall.hallCode}
                        </span>
                    </div>
                    <p
                        className="mt-1 line-clamp-2 text-xs text-muted"
                        title={hall.expo?.title || "—"}
                    >
                        {hall.expo?.title || "—"}
                    </p>
                </div>
                <StatusPill status={hall.status} kind="hall" />
            </div>

            <div className="mt-3 flex items-center gap-2 text-xs text-muted">
                <span className="tabular-nums">
                    {Number(hall.totalArea) || 0} m²
                </span>
                <span aria-hidden="true">·</span>
                <span>{capacity.toLocaleString()} booth capacity</span>
            </div>

            <div className="mt-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-text">
                        {created} of {capacity} booths created
                    </span>
                    <span className="font-semibold tabular-nums text-muted">
                        {utilization}%
                    </span>
                </div>
                <div
                    className="mt-1.5 h-2 overflow-hidden rounded-full bg-bg-soft"
                    role="progressbar"
                    aria-label={`${created} of ${capacity} booths created in ${hall.hallName}`}
                    aria-valuemin={0}
                    aria-valuemax={progressMax}
                    aria-valuenow={Math.min(created, progressMax)}
                >
                    <div
                        className="h-full rounded-full bg-grad-primary transition-[width] duration-300"
                        style={{ width: `${utilization}%` }}
                    />
                </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-field bg-bg-soft px-3 py-2.5">
                {counts.map((item) => (
                    <div key={item.key} className="min-w-0">
                        <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted">
                            <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.tone}`}
                                aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                        </p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-heading">
                            {overviewLoading
                                ? "…"
                                : Number(stats?.[item.key]) || 0}
                        </p>
                    </div>
                ))}
            </div>

            <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-4">
                <Button
                    variant="secondary"
                    size="sm"
                    icon={Eye}
                    onClick={onViewBooths}
                    title={`View booths in ${hall.hallName}`}
                >
                    View booths
                </Button>
                <RowActionsMenu
                    label={`Actions for ${hall.hallName}`}
                    actions={[
                        { key: "edit", label: "Edit hall", icon: Pencil, onSelect: () => onEdit?.() },
                        { key: "delete", label: "Delete hall", icon: Trash2, danger: true, onSelect: () => onDelete?.() }
                    ]}
                />
            </div>
        </article>
    );
};

export default HallCard;
