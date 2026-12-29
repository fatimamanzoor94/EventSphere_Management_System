/*
 * Circular icon badge used on landing cards and the hero stats.
 * `gradient` is the brand badge; `soft` is for light cards;
 * `glass` keeps the icon readable over the hero photo.
 */
const sizes = {
    sm: "h-9 w-9",
    md: "h-11 w-11",
    lg: "h-14 w-14"
};

const tones = {
    gradient: "bg-grad-primary text-white shadow-pill",
    soft: "bg-lavender text-royal",
    glass: "border border-white/40 bg-white/20 text-white shadow-card"
};

const iconSizes = {
    sm: "h-[18px] w-[18px]",
    md: "h-5 w-5",
    lg: "h-6 w-6"
};

const IconBadge = ({ icon: Icon, size = "md", tone = "gradient", className = "" }) => (
    <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full ${
            sizes[size] || sizes.md
        } ${tones[tone] || tones.gradient} ${className}`}
        aria-hidden="true"
    >
        {Icon && <Icon className={iconSizes[size] || iconSizes.md} strokeWidth={1.75} />}
    </span>
);

export default IconBadge;
