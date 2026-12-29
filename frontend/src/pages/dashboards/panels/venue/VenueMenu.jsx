import { useEffect, useRef } from "react";

import { PortalDropdown } from "../../../../components/Ui";

export const MenuItem = ({
    icon: Icon,
    children,
    onClick,
    danger = false,
    disabled = false
}) => (
    <button
        type="button"
        role="menuitem"
        disabled={disabled}
        onClick={onClick}
        className={`flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            danger
                ? "text-danger hover:bg-danger-soft"
                : "text-text hover:bg-ice hover:text-royal"
        }`}
    >
        {Icon && (
            <Icon
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
            />
        )}
        <span className="min-w-0 flex-1">{children}</span>
    </button>
);

/**
 * Portal-backed menu with Escape/click-away close and arrow-key navigation.
 * Anchors are supplied by the caller because the shared Button does not
 * forward refs.
 */
export const VenueDropdownMenu = ({
    open,
    onClose,
    anchorRef,
    align = "right",
    offset = 6,
    ariaLabel,
    className = "",
    children
}) => {
    const menuRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const timer = window.setTimeout(() => {
            menuRef.current
                ?.querySelector('[role="menuitem"]:not([disabled])')
                ?.focus?.();
        }, 30);
        return () => window.clearTimeout(timer);
    }, [open]);

    const handleKeyDown = (event) => {
        if (!menuRef.current) return;

        const items = Array.from(
            menuRef.current.querySelectorAll(
                '[role="menuitem"]:not([disabled])'
            )
        );
        if (!items.length) return;

        const index = items.indexOf(document.activeElement);

        if (event.key === "ArrowDown") {
            event.preventDefault();
            items[(index + 1) % items.length]?.focus();
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            items[(index - 1 + items.length) % items.length]?.focus();
        } else if (event.key === "Home") {
            event.preventDefault();
            items[0]?.focus();
        } else if (event.key === "End") {
            event.preventDefault();
            items[items.length - 1]?.focus();
        } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onClose?.();
            anchorRef.current?.focus?.();
        }
    };

    return (
        <PortalDropdown
            open={open}
            onClose={onClose}
            anchorRef={anchorRef}
            align={align}
            offset={offset}
            className={`overflow-hidden rounded-field border border-line bg-white shadow-lift ${className}`}
        >
            <div
                ref={menuRef}
                role="menu"
                aria-label={ariaLabel}
                onKeyDown={handleKeyDown}
                className="py-1"
            >
                {children}
            </div>
        </PortalDropdown>
    );
};
