import { BOOTH_STATUS_META } from "../../../../components/Ui";
import { boothTone } from "./venueUtils";

const toneClasses = {
    available: "bg-success-soft text-success",
    booked: "bg-primary-100 text-violet",
    blocked: "bg-ice text-muted",
    active: "bg-success-soft text-success",
    inactive: "bg-bg-soft text-muted"
};

const dotClasses = {
    available: "bg-success",
    booked: "bg-violet",
    blocked: "bg-muted",
    active: "bg-success",
    inactive: "bg-muted"
};

const hallTone = (status) => (status === "Active" ? "active" : "inactive");

/**
 * One status treatment for booths and halls. Booth legacy values are grouped
 * through BOOTH_STATUS_META so Reserved/Assigned/Occupied all read as Booked.
 */
export const StatusPill = ({ status, kind = "booth", className = "" }) => {
    const meta = kind === "booth" ? BOOTH_STATUS_META[status] : null;
    const tone = kind === "booth" ? boothTone(status) : hallTone(status);
    const label = meta?.label || status || "—";
    const description =
        kind === "booth"
            ? meta
                ? `${label} — ${meta.description} (status: ${status})`
                : label
            : status === "Active"
              ? "Hall is active and accepts booths."
              : "Hall is inactive.";

    return (
        <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${toneClasses[tone]} ${className}`}
            title={description}
        >
            <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClasses[tone]}`}
                aria-hidden="true"
            />
            {label}
        </span>
    );
};

export default StatusPill;
