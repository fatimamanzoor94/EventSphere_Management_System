const tints = {
    violet: "bg-lavender text-royal",
    ice: "bg-ice text-deep-blue",
    pink: "bg-pink-soft text-pink-600",
    green: "bg-success-soft text-heading",
    orange: "bg-warning-soft text-heading"
};

const FeatureCard = ({ icon: Icon, title, description, tint = "violet", className = "" }) => (
    <article
        className={`card flex h-full flex-col items-start gap-4 p-6 transition duration-250 hover:-translate-y-1 hover:shadow-lift ${className}`}
    >
        <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                tints[tint] || tints.violet
            }`}
        >
            {Icon && <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
        </span>
        <div className="min-w-0">
            <h3 className="text-lg font-bold text-heading">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-text">{description}</p>
        </div>
    </article>
);

export default FeatureCard;