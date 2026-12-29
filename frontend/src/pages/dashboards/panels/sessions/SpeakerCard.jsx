import { CalendarDays, UserRound } from "lucide-react";

import { Avatar } from "../../../../components/Ui";
import SpeakerActions from "./SpeakerActions";

const statusClass = (status) =>
    status === "Active"
        ? "bg-success-soft text-royal"
        : "bg-bg-soft text-muted";

const SpeakerCard = ({
    speaker,
    linkedSessions = [],
    onEdit,
    onDelete,
    onViewSessions
}) => {
    const expertise = Array.isArray(speaker?.expertise)
        ? speaker.expertise.filter(Boolean)
        : [];
    const visibleExpertise = expertise.slice(0, 4);
    const extraExpertise = Math.max(expertise.length - visibleExpertise.length, 0);
    const sessionCount = linkedSessions.length;
    const meta = [speaker?.designation, speaker?.organization]
        .filter(Boolean)
        .join(" \u00b7 ");

    return (
        <article className="card card-hover flex h-full flex-col p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                    <Avatar
                        name={speaker?.fullName}
                        src={speaker?.profileImage}
                        size="lg"
                    />
                    <div className="min-w-0 pt-0.5">
                        <h3
                            className="truncate text-sm font-bold text-heading"
                            title={speaker?.fullName || "Unnamed speaker"}
                        >
                            {speaker?.fullName || "Unnamed speaker"}
                        </h3>
                        {meta ? (
                            <p
                                className="mt-0.5 line-clamp-2 text-xs text-muted"
                                title={meta}
                            >
                                {meta}
                            </p>
                        ) : (
                            <p className="mt-0.5 text-xs text-muted">
                                No role details
                            </p>
                        )}

                        <span
                            className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusClass(
                                speaker?.status
                            )}`}
                            title={`Speaker status: ${
                                speaker?.status || "Unknown"
                            }`}
                        >
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                    speaker?.status === "Active"
                                        ? "bg-success"
                                        : "bg-muted"
                                }`}
                                aria-hidden="true"
                            />
                            {speaker?.status || "Unknown"}
                        </span>
                    </div>
                </div>

                <SpeakerActions
                    speaker={speaker}
                    onEdit={onEdit}
                    onDelete={onDelete}
                />
            </div>

            <p className="mt-4 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-muted">
                {speaker?.bio || "No biography added yet."}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {visibleExpertise.length ? (
                    <>
                        {visibleExpertise.map((item, index) => (
                            <span
                                key={`${item}-${index}`}
                                className="max-w-full truncate rounded-full bg-ice px-2 py-0.5 text-[10px] font-semibold text-deep-blue"
                                title={item}
                            >
                                {item}
                            </span>
                        ))}
                        {extraExpertise > 0 && (
                            <span
                                className="rounded-full bg-bg-soft px-2 py-0.5 text-[10px] font-semibold text-muted"
                                title={expertise.slice(4).join(", ")}
                            >
                                +{extraExpertise}
                            </span>
                        )}
                    </>
                ) : (
                    <span className="text-[11px] text-muted">
                        No expertise tags
                    </span>
                )}
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                    <CalendarDays
                        className="h-3.5 w-3.5 text-violet"
                        strokeWidth={1.75}
                        aria-hidden="true"
                    />
                    {sessionCount} {sessionCount === 1 ? "session" : "sessions"}
                </span>

                {sessionCount > 0 && onViewSessions ? (
                    <button
                        type="button"
                        onClick={() => onViewSessions(speaker)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-royal hover:underline"
                        title={`Show sessions with ${speaker?.fullName || "this speaker"}`}
                    >
                        <UserRound
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                        />
                        View sessions
                    </button>
                ) : (
                    <span className="text-[11px] text-muted">
                        Not scheduled yet
                    </span>
                )}
            </div>
        </article>
    );
};

export default SpeakerCard;
