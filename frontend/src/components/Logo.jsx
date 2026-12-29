import { Link } from "react-router-dom";

import logoSrc from "../assets/eventsphere-logo.svg";

/*
 * One reusable brand mark: the supplied SVG icon plus the EventSphere name,
 * vertically centered. The icon is rendered as-is (object-contain) so its
 * shape, colour and transparent background stay untouched; only the box
 * height changes per size.
 */
const sizes = {
    sm: { image: "h-8 w-8", text: "text-lg" },
    md: { image: "h-9 w-9", text: "text-xl" },
    lg: { image: "h-10 w-10", text: "text-2xl" }
};

const Logo = ({
    variant = "dark",
    size = "md",
    showText = true,
    to = "/",
    className = "",
    onClick
}) => {
    const dimensions = sizes[size] || sizes.md;
    const isLight = variant === "light";

    return (
        <Link
            to={to}
            onClick={onClick}
            className={`inline-flex min-w-0 items-center gap-2.5 no-underline ${
                isLight ? "text-white" : "text-heading"
            } ${className}`}
        >
            <img loading="lazy" decoding="async"
                src={logoSrc}
                alt="EventSphere logo"
                width="40"
                height="40"
                className={`${dimensions.image} shrink-0 object-contain`}
            />
            {showText && (
                <span
                    className={`${dimensions.text} whitespace-nowrap font-extrabold leading-none tracking-tight`}
                >
                    <span className={isLight ? "text-white" : "text-heading"}>Event</span>
                    <span
                        className={
                            isLight
                                ? "gradient-text-light"
                                : "text-gradient"
                        }
                    >
                        Sphere
                    </span>
                </span>
            )}
        </Link>
    );
};

export default Logo;
