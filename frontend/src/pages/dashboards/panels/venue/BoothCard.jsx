import { formatCurrency } from "../../../../utils/format";
import StatusPill from "./StatusPill";
import BoothActions from "./BoothActions";
import {
    areaLabel,
    locationLabel,
    statusBarClass
} from "./venueUtils";

const BoothCard = ({
    booth,
    selected = false,
    onToggleSelected,
    showExpo = true,
    onEdit,
    onBlock,
    onDuplicate,
    onDelete
}) => {
    const number = booth?.boothNumber || "—";
    const name = booth?.boothName || "Unnamed booth";
    const hallName = booth?.hall?.hallName || "";
    const hallCode = booth?.hall?.hallCode || "—";

    return (
        <article
            className={`card card-hover relative flex min-h-[210px] flex-col overflow-hidden p-4 ${
                selected ? "ring-2 ring-violet ring-offset-1" : ""
            }`}
        >
            <span
                className={`absolute inset-x-0 top-0 h-1 ${statusBarClass(
                    booth?.status
                )}`}
                aria-hidden="true"
            />

            <div className="flex items-start justify-between gap-2 pt-1">
                <label className="inline-flex min-w-0 items-center gap-2">
                    <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 cursor-pointer rounded border-line accent-violet"
                        checked={selected}
                        onChange={() => onToggleSelected?.(booth._id)}
                        aria-label={`Select booth ${number}`}
                    />
                    <span className="truncate text-xl font-extrabold tabular-nums text-heading">
                        {number}
                    </span>
                </label>
                <BoothActions
                    booth={booth}
                    onEdit={onEdit}
                    onBlock={onBlock}
                    onDuplicate={onDuplicate}
                    onDelete={onDelete}
                    showQuickEdit={false}
                    compact
                />
            </div>

            <p
                className="mt-1 line-clamp-2 min-h-[2.5em] text-sm text-muted"
                title={name}
            >
                {name}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <span
                    className="inline-flex items-center rounded bg-ice px-1.5 py-0.5 font-mono text-[10px] font-semibold text-deep-blue"
                    title={hallName || "Hall"}
                >
                    {hallCode}
                </span>
                {showExpo && (
                    <span
                        className="min-w-0 break-words"
                        title={booth?.expo?.title || "—"}
                    >
                        {booth?.expo?.title || "—"}
                    </span>
                )}
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                        Area
                    </dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-text">
                        {areaLabel(booth)}
                    </dd>
                </div>
                <div className="text-right">
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                        Price
                    </dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-text">
                        {formatCurrency(booth?.price)}
                    </dd>
                </div>
            </dl>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-3">
                <StatusPill status={booth?.status} />
                <span className="whitespace-nowrap text-[11px] text-muted">
                    {locationLabel(booth)}
                </span>
            </div>
        </article>
    );
};

export default BoothCard;
