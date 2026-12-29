import { Link } from "react-router-dom";
import { ArrowRight, MapPin, Users } from "lucide-react";

import { formatDate, truncate } from "../utils/format";

const palettes = ["#30245C", "#8064A8", "#D946A6", "#5B7FD6"];

const bannerStyle = (expo) => {
    if (expo.bannerImage) return undefined;
    const index = (expo.title || "").length % palettes.length;
    return { backgroundColor: palettes[index] };
};

/*
 * Image-caption expo card used on the public expo list. The caption panel
 * overlaps the image bottom edge; the containing grid is centered so a single
 * expo never looks stretched.
 */
const ImageCaptionCard = ({ expo }) => (
    <article className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-white shadow-card transition duration-250 hover:-translate-y-1 hover:shadow-lift">
        <div className="relative">
            <Link
                to={`/expos/${expo._id}`}
                className="relative block aspect-[4/3] overflow-hidden rounded-t-card bg-grad-caption"
            >
                {expo.bannerImage ? (
                    <img loading="lazy" decoding="async"
                        src={expo.bannerImage}
                        alt={`${expo.title} banner`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                ) : (
                    <div
                        style={bannerStyle(expo)}
                        className="h-full w-full transition duration-500 group-hover:scale-105"
                    />
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-midnight/75 via-midnight/10 to-transparent" />

                <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                    {expo.isPublished && (
                        <span className="badge bg-white/95 text-royal shadow-card">
                            Published
                        </span>
                    )}
                    {expo.featured && (
                        <span className="badge border border-white/30 bg-white/10 text-white backdrop-blur-sm">
                            Featured
                        </span>
                    )}
                </div>
            </Link>

            <div className="relative z-10 -mt-14 px-4">
                <div className="rounded-xl bg-grad-caption p-4 text-white shadow-lift">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">
                        {expo.category || "Expo"}
                    </p>
                    <h3 className="mt-1 line-clamp-2 text-lg font-bold leading-snug text-white">
                        {expo.title}
                    </h3>
                    <p className="mt-1 text-xs text-white/80">
                        {formatDate(expo.startDate)} · {expo.venue ? `${expo.venue}, ` : ""}
                        {expo.city}
                    </p>
                    <Link
                        to={`/expos/${expo._id}`}
                        className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-pink-200 transition-all hover:gap-2.5 hover:text-white"
                    >
                        View event <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                </div>
            </div>
        </div>

        <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
            <p className="line-clamp-2 min-h-[40px] text-sm leading-relaxed text-text">
                {truncate(expo.description, 130)}
            </p>

            <div className="mt-4 space-y-2 text-sm text-text">
                <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-violet" aria-hidden="true" />
                    <span className="truncate">
                        {expo.venue}, {expo.city}
                    </span>
                </p>
                {expo.organizer && (
                    <p className="flex items-center gap-2">
                        <Users className="h-4 w-4 shrink-0 text-violet" aria-hidden="true" />
                        <span className="truncate">
                            Organized by {expo.organizer.fullName}
                        </span>
                    </p>
                )}
            </div>
        </div>
    </article>
);

export default ImageCaptionCard;
