import { Quote, Star } from "lucide-react";

/*
 * Speech-bubble testimonial card. The CSS tail is drawn by
 * `.testimonial-card::after` in index.css; `tail` alternates the corner.
 */
const TestimonialCard = ({ quote, name, role, rating = 5, tail = "left", className = "" }) => (
    <article
        className={`testimonial-card flex h-full flex-col rounded-[16px] border border-line bg-white p-6 shadow-card transition duration-250 hover:-translate-y-1 hover:shadow-lift ${className}`}
        data-tail={tail}
    >
        <div className="flex items-start justify-between gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-lavender text-royal">
                <Quote className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </span>
            <div
                className="flex items-center gap-0.5 text-star"
                role="img"
                aria-label={`${rating} out of 5 stars`}
            >
                {Array.from({ length: rating }).map((_, index) => (
                    <Star key={index} className="h-4 w-4 fill-current" strokeWidth={1.5} />
                ))}
            </div>
        </div>

        <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-heading">
            “{quote}”
        </blockquote>

        <footer className="mt-5 flex items-center gap-3 border-t border-line pt-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-grad-primary text-xs font-bold text-white shadow-pill">
                {name
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase())
                    .join("")}
            </span>
            <div className="min-w-0">
                <p className="truncate text-sm font-bold text-heading">{name}</p>
                <p className="truncate text-xs text-muted">{role}</p>
            </div>
        </footer>
    </article>
);

export default TestimonialCard;
