/*
 * White pill-shaped card that floats over the hero photo. Each card has a
 * rounded-square gradient icon badge and a two-line bold label.
 */
const FloatCard = ({ icon: Icon, title, description, delay = "0s", className = "" }) => (
    <div
        className={`float-card float-animation flex min-w-0 items-center gap-3 px-4 py-3 shadow-card ${className}`}
        style={{ animationDelay: delay }}
    >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-grad-primary text-white shadow-pill">
            {Icon && <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        </span>
        <span className="min-w-0">
            <span className="block text-sm font-bold leading-tight text-heading">
                {title}
            </span>
            {description && (
                <span className="mt-0.5 block text-xs font-semibold text-muted">
                    {description}
                </span>
            )}
        </span>
    </div>
);

export default FloatCard;
