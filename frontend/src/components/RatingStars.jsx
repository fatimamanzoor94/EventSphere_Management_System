import { Star } from "lucide-react";

const RatingStars = ({ rating = 0, outOf = 5, className = "" }) => {
    const value = Math.max(0, Math.min(outOf, Math.round(Number(rating) || 0)));

    return (
        <span
            className={`inline-flex items-center gap-0.5 text-royal ${className}`.trim()}
            aria-label={`${value} out of ${outOf}`}
            role="img"
        >
            {Array.from({ length: outOf }, (_, index) => {
                const filled = index < value;
                return (
                    <Star
                        key={index}
                        className="h-4 w-4"
                        aria-hidden="true"
                        fill={filled ? "currentColor" : "none"}
                        strokeWidth={1.75}
                    />
                );
            })}
        </span>
    );
};

export default RatingStars;
