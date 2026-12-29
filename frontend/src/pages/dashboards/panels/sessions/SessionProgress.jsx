import {
    capacityOf,
    fillPercent,
    registeredOf
} from "./sessionUtils";

const widthClass = (percent) => {
    if (percent >= 100) return "100%";
    if (percent <= 0) return "0%";
    return `${percent}%`;
};

const SessionProgress = ({ session, className = "", showLabel = true }) => {
    const registered = registeredOf(session);
    const capacity = capacityOf(session);
    const percent = fillPercent(session);
    const label = capacity
        ? `${registered} of ${capacity} registered`
        : `${registered} registered`;

    return (
        <div className={className}>
            {showLabel && (
                <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium text-muted">
                        {label}
                    </span>
                    {capacity > 0 && (
                        <span className="shrink-0 font-semibold tabular-nums text-muted">
                            {percent}%
                        </span>
                    )}
                </div>
            )}
            <div
                className={`mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg-soft ${
                    showLabel ? "" : "mt-0"
                }`}
                role="progressbar"
                aria-label={`${label} for ${session?.title || "session"}`}
                aria-valuemin={0}
                aria-valuemax={capacity || Math.max(registered, 1)}
                aria-valuenow={capacity ? Math.min(registered, capacity) : registered}
            >
                <div
                    className="h-full rounded-full bg-grad-primary transition-[width] duration-300"
                    style={{ width: widthClass(percent) }}
                />
            </div>
        </div>
    );
};

export default SessionProgress;
