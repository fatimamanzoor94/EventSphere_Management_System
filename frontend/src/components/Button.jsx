import { Link } from "react-router-dom";

/*
 * One shared button primitive for the whole app.
 * Every button / button-like link should render through this component so the
 * icon + label row, pill shape, spacing and states stay consistent.
 */
const Spinner = () => (
    <span
        className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
        aria-hidden="true"
    />
);

const variantClasses = {
    primary:
        "border-transparent bg-grad-primary text-white shadow-pill hover:-translate-y-px hover:brightness-105",
    cta:
        "border-transparent bg-grad-brand text-white shadow-pill hover:-translate-y-px hover:brightness-105",
    secondary:
        "border-royal bg-white text-royal hover:bg-lavender",
    outline:
        "border-royal bg-white text-royal hover:bg-lavender",
    "outline-gradient": "btn-gradient-outline bg-white hover:-translate-y-px",
    "nav-outline":
        "border-white/60 bg-transparent text-white hover:border-white hover:bg-white/10",
    ghost:
        "border-white/25 bg-white/10 text-white hover:bg-white/20",
    light:
        "border-transparent bg-white text-heading shadow-pill hover:-translate-y-px hover:bg-ice",
    subtle:
        "border-transparent bg-transparent text-muted hover:bg-ice hover:text-royal",
    danger:
        "border-transparent bg-danger text-white shadow-pill hover:-translate-y-px hover:brightness-95",
    "danger-outline":
        "border-danger bg-white text-heading hover:bg-danger-soft",
    success:
        "border-transparent bg-success text-white shadow-pill hover:-translate-y-px hover:brightness-95",
    logout:
        "border-transparent bg-transparent text-heading hover:bg-danger-soft hover:text-heading",
    bare:
        "border-transparent bg-transparent p-0 text-left shadow-none hover:translate-y-0 hover:brightness-100",
    "icon-view":
        "border-ice bg-ice text-deep-blue hover:brightness-95",
    "icon-edit":
        "border-lavender bg-lavender text-royal hover:brightness-95",
    "icon-navy":
        "border-ice bg-ice text-deep-blue hover:brightness-95",
    "icon-delete":
        "border-danger-soft bg-danger-soft text-heading hover:brightness-95",
    "icon-success":
        "border-success-soft bg-success-soft text-heading hover:brightness-95",
    "icon-neutral":
        "border-line bg-ice text-slate-600 hover:brightness-95"
};

const sizeClasses = {
    md: "px-5 py-2.5 text-sm",
    sm: "px-3.5 py-2 text-xs",
    icon: "h-[28px] w-[34px] !rounded-md p-0 text-xs",
    bare: "rounded-full p-0"
};

const Button = ({
    variant = "primary",
    size = "md",
    icon: Icon,
    iconPosition = "left",
    loading = false,
    disabled = false,
    fullWidth = false,
    as,
    to,
    href,
    className = "",
    children,
    onClick,
    type = "button",
    ...props
}) => {
    const Component = to || as === Link ? Link : as === "a" || href ? "a" : as || "button";
    const isNativeButton = Component === "button";
    const isUnavailable = disabled || loading;

    const handleClick = (event) => {
        if (isUnavailable) {
            event.preventDefault();
            return;
        }
        onClick?.(event);
    };

    const iconNode = loading ? (
        <Spinner />
    ) : Icon ? (
        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
    ) : null;

    const classes = [
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border font-semibold leading-none no-underline select-none transition duration-150 ease-soft",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet focus-visible:ring-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:brightness-100",
        variantClasses[variant] || variantClasses.primary,
        sizeClasses[size] || sizeClasses.md,
        fullWidth ? "w-full" : "",
        className
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <Component
            {...(isNativeButton ? { type, disabled: isUnavailable } : {})}
            {...(to ? { to } : {})}
            {...(href ? { href } : {})}
            {...props}
            onClick={handleClick}
            aria-disabled={isUnavailable || undefined}
            aria-busy={loading || undefined}
            className={classes}
        >
            {iconPosition === "right" ? (
                <>
                    {children}
                    {iconNode}
                </>
            ) : (
                <>
                    {iconNode}
                    {children}
                </>
            )}
        </Component>
    );
};

export default Button;