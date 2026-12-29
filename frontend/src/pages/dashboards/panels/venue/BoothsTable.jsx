import {
    ArrowDown,
    ArrowUp,
    ChevronsUpDown
} from "lucide-react";

import { formatCurrency } from "../../../../utils/format";
import BoothActions from "./BoothActions";
import StatusPill from "./StatusPill";
import { SelectAllCheckbox } from "./VenuePrimitives";
import { areaLabel, locationLabel } from "./venueUtils";

const SortableHeader = ({ label, field, filters, onSort, className = "" }) => {
    const active = filters.sortBy === field;
    const ascending = active && filters.order === "asc";
    const Icon = !active ? ChevronsUpDown : ascending ? ArrowUp : ArrowDown;

    return (
        <th
            scope="col"
            aria-sort={
                active ? (ascending ? "ascending" : "descending") : "none"
            }
            className={`px-4 py-3.5 ${className}`}
        >
            <button
                type="button"
                onClick={() => onSort(field)}
                className="inline-flex items-center gap-1 font-semibold uppercase tracking-[0.1em] hover:text-heading"
                aria-label={`Sort by ${label}${
                    active ? (ascending ? ", descending" : ", ascending") : ""
                }`}
            >
                {label}
                <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-violet" : "text-muted/60"
                    }`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                />
            </button>
        </th>
    );
};

const BoothsTable = ({
    booths = [],
    showExpo = true,
    filters,
    onSort,
    selectedIds,
    onToggleSelected,
    allSelected = false,
    someSelected = false,
    onToggleSelectAll,
    onEdit,
    onBlock,
    onDuplicate,
    onDelete,
    footer
}) => (
    <section className="card overflow-hidden">
        <div className="thin-scroll max-h-[68vh] overflow-auto">
            <table
                aria-label="Booths"
                className="w-full text-left text-[13px]"
                style={{ minWidth: showExpo ? 960 : 840 }}
            >
                <thead className="table-head sticky top-0 z-10">
                    <tr>
                        <th scope="col" className="w-12 px-4 py-3.5">
                            <SelectAllCheckbox
                                checked={allSelected}
                                indeterminate={someSelected && !allSelected}
                                onChange={onToggleSelectAll}
                                label="Select all booths on this page"
                            />
                        </th>
                        <SortableHeader
                            label="Booth"
                            field="boothNumber"
                            filters={filters}
                            onSort={onSort}
                        />
                        <SortableHeader
                            label="Hall"
                            field="hall"
                            filters={filters}
                            onSort={onSort}
                        />
                        {showExpo && (
                            <th scope="col" className="px-4 py-3.5">
                                Expo
                            </th>
                        )}
                        <th scope="col" className="hidden px-4 py-3.5 lg:table-cell">
                            Location
                        </th>
                        <SortableHeader
                            label="Area"
                            field="area"
                            filters={filters}
                            onSort={onSort}
                        />
                        <SortableHeader
                            label="Price"
                            field="price"
                            filters={filters}
                            onSort={onSort}
                            className="text-right"
                        />
                        <SortableHeader
                            label="Status"
                            field="status"
                            filters={filters}
                            onSort={onSort}
                        />
                        <th scope="col" className="w-[112px] px-4 py-3.5 text-right">
                            Actions
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-line">
                    {booths.map((booth) => {
                        const selected = selectedIds?.has(booth._id);
                        const hallName = booth.hall?.hallName || "—";
                        const hallCode = booth.hall?.hallCode || "—";

                        return (
                            <tr
                                key={booth._id}
                                className={`transition-colors hover:bg-ice ${
                                    selected ? "bg-ice/60" : ""
                                }`}
                            >
                                <td className="px-4 py-3">
                                    <input
                                        type="checkbox"
                                        className="h-4 w-4 cursor-pointer rounded border-line accent-violet"
                                        checked={Boolean(selected)}
                                        onChange={() =>
                                            onToggleSelected?.(booth._id)
                                        }
                                        aria-label={`Select booth ${booth.boothNumber}`}
                                    />
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex min-w-0 flex-col">
                                        <span className="truncate font-semibold text-heading">
                                            {booth.boothNumber || "—"}
                                        </span>
                                        <span
                                            className="truncate text-xs text-muted"
                                            title={booth.boothName || "—"}
                                        >
                                            {booth.boothName || "—"}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-4 py-3">
                                    <span
                                        className="inline-flex max-w-full items-center rounded bg-ice px-2 py-0.5 font-mono text-[10px] font-semibold text-deep-blue"
                                        title={`${hallName}${hallCode !== "—" ? ` (${hallCode})` : ""}`}
                                    >
                                        {hallCode}
                                    </span>
                                </td>
                                {showExpo && (
                                    <td className="px-4 py-3">
                                        <span
                                            className="block whitespace-normal break-words text-muted"
                                            title={booth.expo?.title || "—"}
                                        >
                                            {booth.expo?.title || "—"}
                                        </span>
                                    </td>
                                )}
                                <td className="hidden whitespace-nowrap px-4 py-3 text-muted lg:table-cell">
                                    {locationLabel(booth)}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">
                                    {areaLabel(booth)}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-text">
                                    {formatCurrency(booth.price)}
                                </td>
                                <td className="px-4 py-3">
                                    <StatusPill status={booth.status} />
                                </td>
                                <td className="px-4 py-3">
                                    <BoothActions
                                        booth={booth}
                                        onEdit={() => onEdit?.(booth)}
                                        onBlock={() => onBlock?.(booth)}
                                        onDuplicate={() => onDuplicate?.(booth)}
                                        onDelete={() => onDelete?.(booth)}
                                    />
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
        {footer}
    </section>
);

export default BoothsTable;
