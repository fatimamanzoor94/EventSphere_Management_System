import { AlertTriangle, MapPin } from "lucide-react";

import { Avatar } from "../../../../components/Ui";
import SessionActions from "./SessionActions";
import SessionProgress from "./SessionProgress";
import SessionStatusPill from "./SessionStatusPill";
import { speakerOf } from "./sessionUtils";

const SessionTimelineCard = ({
    session,
    overlaps = [],
    onEdit,
    onDuplicate,
    onCancel,
    onDelete
}) => {
    const speaker = speakerOf(session);

    return (
        <article
            className="rounded-field border border-line bg-white p-4 shadow-soft transition hover:border-violet/30 hover:shadow-lift"
            aria-label={`${session.title} session`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h4
                            className="min-w-0 text-sm font-bold text-heading"
                            title={session.title}
                        >
                            {session.title || "Untitled session"}
                        </h4>
                        {overlaps.length > 0 && (
                            <span
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-heading"
                                title={`Overlaps with: ${overlaps.join(", ")}`}
                            >
                                <AlertTriangle
                                    className="h-3 w-3"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                Overlap
                            </span>
                        )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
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
                        {session.topic && session.topic !== session.title && (
                            <span
                                className="inline-flex max-w-full items-center rounded-full bg-ice px-2 py-0.5 text-[10px] font-semibold text-deep-blue"
                                title={session.topic}
                            >
                                <span className="truncate">{session.topic}</span>
                            </span>
                        )}
                    </div>
                </div>

                <SessionActions
                    session={session}
                    onEdit={onEdit}
                    onDuplicate={onDuplicate}
                    onCancel={onCancel}
                    onDelete={onDelete}
                    showQuickEdit={false}
                    compact
                />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {speaker ? (
                    <>
                        <Avatar
                            name={speaker.fullName}
                            src={speaker.profileImage}
                            size="sm"
                        />
                        <div className="min-w-0">
                            <p
                                className="truncate font-semibold text-text"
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
                    </>
                ) : (
                    <span className="text-muted">No speaker assigned</span>
                )}
            </div>

            <SessionProgress session={session} className="mt-3" />

            <div className="mt-3 flex items-center justify-between gap-2">
                <SessionStatusPill status={session.status} />
                {session.description && (
                    <p
                        className="line-clamp-2 max-w-[60%] text-right text-[11px] text-muted"
                        title={session.description}
                    >
                        {session.description}
                    </p>
                )}
            </div>
        </article>
    );
};

export default SessionTimelineCard;
