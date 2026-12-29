/*
 * Centered section heading with thin rules on both sides.
 * Used across the public marketing pages so every section reads the same.
 */
const SectionTitle = ({
    title,
    description,
    tone = "light",
    as: Heading = "h2",
    className = ""
}) => {
    const line = tone === "dark" ? "bg-white/20" : "bg-line";
    const titleColor = tone === "dark" ? "text-white" : "text-heading";
    const descriptionColor = tone === "dark" ? "text-white/75" : "text-muted";

    return (
        <div className={`flex flex-col items-center text-center ${className}`}>
            <div className="flex w-full items-center gap-3 sm:gap-5">
                <span className={`h-px flex-1 ${line}`} aria-hidden="true" />
                <Heading
                    className={`text-[clamp(1.75rem,3vw,2rem)] font-semibold leading-tight tracking-tight ${titleColor}`}
                >
                    {title}
                </Heading>
                <span className={`h-px flex-1 ${line}`} aria-hidden="true" />
            </div>
            {description && (
                <p className={`mt-3 max-w-2xl text-sm leading-relaxed sm:text-base ${descriptionColor}`}>
                    {description}
                </p>
            )}
        </div>
    );
};

export default SectionTitle;
