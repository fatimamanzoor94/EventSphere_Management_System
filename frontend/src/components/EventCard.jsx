import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Heart, MapPin } from "lucide-react";

import { formatDate } from "../utils/format";

const EventCard = ({ expo, className = "" }) => {
    const startDate = expo?.startDate ? new Date(expo.startDate) : null;
    const day = startDate && !Number.isNaN(startDate.getTime()) ? startDate.getDate() : null;
    const month =
        startDate && !Number.isNaN(startDate.getTime())
            ? startDate.toLocaleString("en-US", { month: "short" })
            : null;
    const attendeeCount = Number(expo?.registrationCount ?? expo?.attendeesCount);
    const hasAttendees = Number.isFinite(attendeeCount) && attendeeCount >= 0;
    const status = expo?.status || (expo?.isPublished ? "Published" : "Draft");
    const statusClass =
        status === "Published"
            ? "bg-success-soft text-heading"
            : status === "Draft"
              ? "bg-warning-soft text-heading"
              : "bg-lavender text-royal";

    return (
        <article
            className={`group flex h-full flex-col overflow-hidden rounded-card border border-line bg-white shadow-card transition duration-250 hover:-translate-y-1 hover:shadow-lift ${className}`}
        >
            <div className="relative aspect-[16/10] overflow-hidden bg-ice">
                {expo?.bannerImage ? (
                    <img loading="lazy" decoding="async"
                        src={expo.bannerImage}
                        alt={`${expo.title || "Event"} banner`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                ) : (
                    <div className="h-full w-full bg-grad-caption" />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-midnight/35 to-transparent" />

                {(day || month) && (
                    <div className="absolute left-3 top-3 flex flex-col items-center rounded-xl bg-white px-2.5 py-1.5 text-center shadow-card">
                        <span className="text-lg font-extrabold leading-none text-heading">
                            {day ?? "—"}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                            {month ?? ""}
                        </span>
                    </div>
                )}

                <span className={`badge absolute left-[76px] top-3 ${statusClass}`}>
                    {status}
                </span>

                {/* TODO: wire to an expo bookmark API when one exists. */}
                <button
                    type="button"
                    aria-label={`Save ${expo?.title || "event"}`}
                    className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-muted shadow-card transition hover:text-pink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet"
                >
                    <Heart className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
            </div>

            <div className="flex flex-1 flex-col p-4">
                <h3 className="line-clamp-2 text-base font-bold leading-snug text-heading">
                    {expo?.title || "Untitled event"}
                </h3>

                <div className="mt-3 space-y-1.5 text-sm text-muted">
                    <p className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-violet" aria-hidden="true" />
                        <span className="truncate">
                            {expo?.venue ? `${expo.venue}, ${expo.city || ""}` : expo?.city || "Location TBA"}
                        </span>
                    </p>
                    <p className="flex items-center gap-2">
                        <CalendarDays className="h-4 w-4 shrink-0 text-violet" aria-hidden="true" />
                        <span className="truncate">
                            {expo?.startDate
                                ? `${formatDate(expo.startDate)}${expo.endDate ? ` – ${formatDate(expo.endDate)}` : ""}`
                                : "Date TBA"}
                        </span>
                    </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                    {hasAttendees && (
                        <span className="text-xs font-medium text-muted">
                            {attendeeCount.toLocaleString()} attendees
                        </span>
                    )}
                    <Link
                        to={`/expos/${expo?._id}`}
                        className="ml-auto inline-flex items-center gap-1 rounded-full bg-grad-primary px-3.5 py-1.5 text-xs font-bold text-white shadow-pill transition hover:brightness-105"
                    >
                        Register <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                </div>
            </div>
        </article>
    );
};

export default EventCard;