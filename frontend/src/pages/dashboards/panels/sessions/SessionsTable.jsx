import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import { Avatar } from "../../../../components/Ui";
import { formatDate, formatTime } from "../../../../utils/format";
import SessionActions from "./SessionActions";
import SessionProgress from "./SessionProgress";
import SessionStatusPill from "./SessionStatusPill";
import { speakerOf } from "./sessionUtils";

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
                onClick={() => onSort?.(field)}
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

const SessionsTable = ({
    sessions = [],
    filters,
    onSort,
    onEdit,
    onDuplicate,
    onCancel,
    onDelete,
    footer
}) => (
    <div className="card overflow-hidden">
        <div className="thin-scroll max-h-[68vh] overflow-auto">
            <table
                aria-label="Sessions"
                className="w-full text-left text-[13px]"
                style={{ minWidth: 900 }}
            >
                <thead className="table-head sticky top-0 z-10">
                    <tr>
                        <SortableHeader
                            label="Session"
                            field="title"
                            filters={filters}
                            onSort={onSort}
                        />
                        <SortableHeader
                            label="Date & time"
                            field="startTime"
                            filters={filters}
                            onSort={onSort}
                        />
                        <th
                            scope="col"
                            className="hidden px-4 py-3.5 lg:table-cell"
                        >
                            Hall
                        </th>
                        <th
                            scope="col"
                            className="hidden px-4 py-3.5 lg:table-cell"
                        >
                            Speaker
                        </th>
                        <SortableHeader
                            label="Registrations"
                            field="registeredCount"
                            filters={filters}
                            onSort={onSort}
                            className="w-[176px]"
                        />
                        <th scope="col" className="px-4 py-3.5">
                            Status
                        </th>
                        <th
                            scope="col"
                            className="w-[104px] px-4 py-3.5 text-right"
                        >
                            Actions
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-line">
                    {sessions.map((session) => {
                        const speaker = speakerOf(session);
                        const meta = [
                            session.location || "No hall",
                            speaker?.fullName || "Unassigned"
                        ];

                        return (
                            <tr
                                key={session._id}
                                className="transition-colors hover:bg-ice"
                            >
                                <td className="px-4 py-3">
                                    <div className="flex min-w-0 flex-col">
                                        <span
                                            className="truncate font-semibold text-heading"
                                            title={session.title || "Untitled session"}
                                        >
                                            {session.title || "Untitled session"}
                                        </span>
                                        {session.description && (
                                            <span
                                                className="mt-0.5 line-clamp-1 text-xs text-muted"
                                                title={session.description}
                                            >
                                                {session.description}
                                            </span>
                                        )}
                                        <span
                                            className="mt-1 truncate text-[11px] text-muted lg:hidden"
                                            title={meta.join(" \u00b7 ")}
                                        >
                                            {meta.join(" \u00b7 ")}
                                        </span>
                                    </div>
                                </td>

                                <td className="whitespace-nowrap px-4 py-3">
                                    <p className="font-medium text-text">
                                        {formatDate(session.startTime)}
                                    </p>
                                    <p className="text-xs tabular-nums text-muted">
                                        {formatTime(session.startTime)}{" "}
                                        {"\u2013"}{" "}
                                        {formatTime(session.endTime)}
                                    </p>
                                </td>

                                <td className="hidden max-w-[180px] px-4 py-3 lg:table-cell">
                                    <span
                                        className="block truncate text-muted"
                                        title={session.location || "No hall set"}
                                    >
                                        {session.location || "\u2014"}
                                    </span>
                                </td>

                                <td className="hidden max-w-[220px] px-4 py-3 lg:table-cell">
                                    {speaker ? (
                                        <div className="flex min-w-0 items-center gap-2">
                                            <Avatar
                                                name={speaker.fullName}
                                                src={speaker.profileImage}
                                                size="sm"
                                            />
                                            <div className="min-w-0">
                                                <p
                                                    className="truncate font-medium text-text"
                                                    title={speaker.fullName}
                                                >
                                                    {speaker.fullName}
                                                </p>
                                                {(speaker.designation ||
                                                    speaker.organization) && (
                                                    <p
                                                        className="truncate text-[11px] text-muted"
                                                        title={[
                                                            speaker.designation,
                                                            speaker.organization
                                                        ]
                                                            .filter(Boolean)
                                                            .join(" \u00b7 ")}
                                                    >
                                                        {[
                                                            speaker.designation,
                                                            speaker.organization
                                                        ]
                                                            .filter(Boolean)
                                                            .join(" \u00b7 ")}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <span className="text-muted">
                                            Unassigned
                                        </span>
                                    )}
                                </td>

                                <td className="px-4 py-3">
                                    <SessionProgress
                                        session={session}
                                        className="min-w-[140px]"
                                    />
                                </td>

                                <td className="px-4 py-3">
                                    <SessionStatusPill
                                        status={session.status}
                                    />
                                </td>

                                <td className="px-4 py-3">
                                    <SessionActions
                                        session={session}
                                        onEdit={() => onEdit?.(session)}
                                        onDuplicate={() =>
                                            onDuplicate?.(session)
                                        }
                                        onCancel={() => onCancel?.(session)}
                                        onDelete={() => onDelete?.(session)}
                                    />
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
        {footer}
    </div>
);

export default SessionsTable;
