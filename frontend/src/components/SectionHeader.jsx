import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Button from "./Button";

/*
 * Left-aligned marketing section header with an optional pill label,
 * title, subtitle and a right-aligned action button.
 */
const SectionHeader = ({
    label,
    title,
    subtitle,
    actionLabel,
    actionTo = "#",
    className = ""
}) => {
    const isRoute = typeof actionTo === "string" && actionTo.startsWith("/");

    return (
        <div className={`flex flex-wrap items-end justify-between gap-4 ${className}`}>
            <div className="min-w-0">
                {label && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-100 px-3 py-1 text-xs font-semibold text-primary-600">
                        {label}
                    </span>
                )}
                <h2 className="mt-3 text-2xl font-bold tracking-tight text-heading sm:text-3xl">
                    {title}
                </h2>
                {subtitle && (
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
                        {subtitle}
                    </p>
                )}
            </div>
            {actionLabel && (
                <Button
                    as={isRoute ? Link : "a"}
                    {...(isRoute ? { to: actionTo } : { href: actionTo })}
                    variant="outline"
                    size="sm"
                >
                    {actionLabel} <ArrowRight className="h-4 w-4" />
                </Button>
            )}
        </div>
    );
};

export default SectionHeader;
