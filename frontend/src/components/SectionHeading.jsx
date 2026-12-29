import SectionBadge from "./SectionBadge";

/*
 * Marketing section heading with an optional badge, a gradient word and an
 * action slot (used by the testimonial arrows).
 */
const SectionHeading = ({
    label,
    title,
    gradientWord,
    subtitle,
    action,
    align = "left",
    as: Heading = "h2",
    className = ""
}) => {
    const centered = align === "center";

    return (
        <div
            className={`flex flex-wrap items-end justify-between gap-4 ${
                centered ? "text-center" : "text-left"
            } ${className}`}
        >
            <div className={centered ? "mx-auto min-w-0" : "min-w-0"}>
                {label && <SectionBadge>{label}</SectionBadge>}
                <Heading
                    className={`mt-3 text-[clamp(1.75rem,3.4vw,2.5rem)] font-extrabold leading-tight text-heading`}
                >
                    {title}
                    {gradientWord && (
                        <>
                            {title ? " " : ""}
                            <span className="text-gradient">{gradientWord}</span>
                        </>
                    )}
                </Heading>
                {subtitle && (
                    <p
                        className={`mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base ${
                            centered ? "mx-auto" : ""
                        }`}
                    >
                        {subtitle}
                    </p>
                )}
            </div>
            {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </div>
    );
};

export default SectionHeading;
