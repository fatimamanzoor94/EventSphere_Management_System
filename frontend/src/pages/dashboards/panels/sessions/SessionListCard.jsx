import { CalendarDays, MapPin } from "lucide-react";

import { Avatar } from "../../../../components/Ui";
import { formatDate, formatTime } from "../../../../utils/format";
import SessionActions from "./SessionActions";
import SessionProgress from "./SessionProgress";
import SessionStatusPill from "./SessionStatusPill";
import { speakerOf } from "./sessionUtils";

const SessionListCard = ({
    session,
    onEdit,
    onDuplicate,
    onCancel,
    onDelete
}) => {
    const speaker = speakerOf(session);

    return (
        <article className="card p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3
                        className="text-sm font-bold text-heading"
                        title={session.title || "Untitled session"}
                    >
                        {session.title || "Untitled session"}
                    </h3>
                    {session.description && (
                        <p
                            className="mt-1 line-clamp-2 text-xs text-muted"
                            title={session.description}
                        >
                            {session.description}
                        </p>
                    )}
                </div>
                <SessionActions
                    session={session}
                    onEdit={() => onEdit?.(session)}
                    onDuplicate={() => onDuplicate?.(session)}
                    onCancel={() => onCancel?.(session)}
                    onDelete={() => onDelete?.(session)}
                />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                    <CalendarDays
                        className="h-3.5 w-3.5 text-violet"
                        strokeWidth={1.75}
                        aria-hidden="true"
                    />
                    <span className="font-medium text-text">
                        {formatDate(session.startTime)}
                    </span>
                    <span className="tabular-nums">
                        {formatTime(session.startTime)} {"\u2013"}{" "}
                        {formatTime(session.endTime)}
                    </span>
                </span>
                <span className="inline-flex min-w-0 items-center gap-1">
                    <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-violet"
                        strokeWidth={1.75}
                        aria-hidden="true"
                    />
                    <span
                        className="truncate"
                        title={session.location || "No hall set"}
                    >
                        {session.location || "No hall set"}
                    </span>
                </span>
            </div>

            {speaker && (
                <div className="mt-3 flex items-center gap-2">
                    <Avatar
                        name={speaker.fullName}
                        src={speaker.profileImage}
                        size="sm"
                    />
                    <div className="min-w-0">
                        <p
                            className="truncate text-xs font-semibold text-text"
                            title={speaker.fullName}
                        >
                            {speaker.fullName}
                        </p>
                        {(speaker.designation || speaker.organization) && (
                            <p
                                className="truncate text-[11px] text-muted"
                                title={[speaker.designation, speaker.organization]
                                    .filter(Boolean)
                                    .join(" \u00b7 ")}
                            >
                                {[speaker.designation, speaker.organization]
                                    .filter(Boolean)
                                    .join(" \u00b7 ")}
                            </p>
                        )}
                    </div>
                </div>
            )}

            <SessionProgress session={session} className="mt-3" />

            <div className="mt-3 flex items-center justify-between gap-2">
                <SessionStatusPill status={session.status} />
                {session.topic && session.topic !== session.title && (
                    <span
                        className="max-w-[50%] truncate rounded-full bg-ice px-2 py-0.5 text-[10px] font-semibold text-deep-blue"
                        title={session.topic}
                    >
                        {session.topic}
                    </span>
                )}
            </div>
        </article>
    );
};

export default SessionListCard;
