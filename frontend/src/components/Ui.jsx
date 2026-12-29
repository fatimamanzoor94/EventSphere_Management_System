import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
    AlertCircle,
    ArrowUpRight,
    ChevronLeft,
    ChevronRight,
    Inbox,
    X
} from "lucide-react";
import { initials } from "../utils/format";
import Button from "./Button";

/* ============================================================
   STATUS TOKENS — meaningful muted colours for every state
   ============================================================ */
const statusStyles = {
    Published: "green",
    Draft: "slate",
    Cancelled: "slate",
    Completed: "cyan",
    Pending: "amber",
    Approved: "green",
    Rejected: "red",
    Available: "green",
    Reserved: "steel",
    Booked: "steel",
    Assigned: "steel",
    Occupied: "steel",
    Blocked: "red",
    Unavailable: "red",
    Active: "green",
    Inactive: "slate",
    Scheduled: "steel",
    Registered: "green",
    Attended: "cyan",
    Open: "amber",
    "In Progress": "steel",
    Resolved: "green",
    Closed: "slate",
    Sent: "green",
    Failed: "red",
    Admin: "navy",
    Organizer: "steel",
    Exhibitor: "amber",
    Attendee: "green",
    Low: "amber",
    Expired: "slate"
};

/* Booth statuses kept in the database are legacy values. These labels group
 * equivalent meanings so organizers see one clear state, with the raw value
 * and explanation available on hover. */
export const BOOTH_STATUS_META = Object.freeze({
    Available: { label: "Available", tone: "green", description: "Open for reservation requests." },
    Reserved: { label: "Booked", tone: "steel", description: "Approved reservation request; held for that exhibitor." },
    Booked: { label: "Booked", tone: "steel", description: "Confirmed booking." },
    Assigned: { label: "Booked", tone: "steel", description: "Organizer-assigned exhibitor; same as booked." },
    Occupied: { label: "Booked", tone: "steel", description: "Older occupied status; treated as booked." },
    Blocked: { label: "Blocked", tone: "red", description: "Organizer blocked this booth; not available for reservation." },
    Unavailable: { label: "Blocked", tone: "red", description: "Older unavailable status; treated as blocked." }
});

const statusClasses = {
    green: "bg-success-soft text-heading",
    amber: "bg-warning-soft text-heading",
    red: "bg-danger-soft text-heading",
    slate: "bg-bg-soft text-muted",
    steel: "bg-primary-100 text-primary",
    navy: "bg-primary-100 text-primary",
    cyan: "bg-blue-soft text-blue"
};

const statusTextClasses = {
    green: "text-royal",
    amber: "text-royal",
    red: "text-danger",
    slate: "text-muted",
    steel: "text-deep-blue",
    navy: "text-blue-800",
    cyan: "text-deep-blue"
};

const toneFor = (value) => statusStyles[value] || "slate";

/* ------------------------------------------------------------
   StatusBadge / StatusText
   ------------------------------------------------------------ */
export const StatusBadge = ({ value, label }) => {
    const meta = BOOTH_STATUS_META[value];
    const text = label || meta?.label || value || "—";

    return (
        <span
            className={`badge ${statusClasses[toneFor(value)] || statusClasses.slate}`}
            title={meta ? `${text} — ${meta.description} (status: ${value})` : undefined}
        >
            {text}
        </span>
    );
};

export const StatusText = ({ value }) => {
    const meta = BOOTH_STATUS_META[value];
    const text = meta?.label || value || "—";

    return (
        <span
            className={`text-[11px] font-bold uppercase tracking-wide ${
                statusTextClasses[toneFor(value)] || statusTextClasses.slate
            }`}
            title={meta ? `${text} — ${meta.description} (status: ${value})` : undefined}
        >
            {text}
        </span>
    );
};

/* ------------------------------------------------------------
   StatCard — one reusable card for every Overview
   ------------------------------------------------------------ */
export const StatCard = ({
    label,
    value,
    icon: Icon,
    hint,
    trend = true,
    onClick
}) => {
    const content = (
        <>
            <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-bg-soft text-muted">
                    {Icon && <Icon className="h-6 w-6" strokeWidth={1.5} />}
                </span>
                {trend && (
                    <ArrowUpRight
                        className="h-4 w-4 text-royal"
                        strokeWidth={2}
                        aria-hidden="true"
                    />
                )}
            </div>
            <div className="mt-3">
                <p className="text-[13px] font-semibold text-slate-700">{label}</p>
                <p className="mt-1 text-[15px] font-semibold text-muted sm:text-base">
                    {typeof value === "number" ? value.toLocaleString() : value ?? "—"}
                </p>
                {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
            </div>
        </>
    );

    const classes =
        "card card-hover !flex min-h-[124px] !flex-col !items-stretch !justify-between !p-4 text-left sm:!p-5";

    if (onClick) {
        return (
            <Button variant="bare" size="bare" className={`${classes} cursor-pointer`} onClick={onClick}>
                {content}
            </Button>
        );
    }

    return <div className={classes}>{content}</div>;
};

/* ------------------------------------------------------------
   ChartCard / PageHeader / DateChip / IconTile
   ------------------------------------------------------------ */
export const ChartCard = ({ title, subtitle, action, children, className = "", ariaLabel }) => (
    <section className={`card p-5 ${className}`} aria-label={ariaLabel || (title ? `${title} chart` : undefined)}>
        {(title || action) && (
            <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                    {title && <h2 className="panel-title">{title}</h2>}
                    {subtitle && <p className="panel-subtitle mt-1">{subtitle}</p>}
                </div>
                {action}
            </header>
        )}
        {children}
    </section>
);

export const PageHeader = ({ eyebrow, title, subtitle, actions, date }) => (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
            {eyebrow && (
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                    {eyebrow}
                </p>
            )}
            <h1 className="mt-1 text-2xl font-extrabold text-heading">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {(actions || date) && (
            <div className="flex flex-wrap items-center gap-2">
                {actions}
                {date && <DateChip value={date} />}
            </div>
        )}
    </div>
);

export const DateChip = ({ value }) => (
    <span className="date-chip">
        <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
        >
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M16 3v4M8 3v4M3 11h18" />
        </svg>
        {value}
    </span>
);

export const IconTile = ({ icon: Icon, tone = "steel", className = "" }) => {
    const tones = {
        steel: "bg-primary-100 text-primary",
        navy: "bg-primary-100 text-primary",
        cyan: "bg-blue-soft text-blue",
        green: "bg-success-soft text-heading",
        amber: "bg-warning-soft text-heading",
        red: "bg-danger-soft text-heading",
        slate: "bg-bg-soft text-muted"
    };
    return (
        <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                tones[tone] || tones.steel
            } ${className}`}
        >
            {Icon && <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        </span>
    );
};

/* ------------------------------------------------------------
   PillButton / ActionIconButton / FilterBar
   ------------------------------------------------------------ */
export const PillButton = ({ variant = "secondary", icon, children, ...props }) => (
    <Button variant={variant} icon={icon} {...props}>
        {children}
    </Button>
);

export const ActionIconButton = ({ icon, tone = "cyan", label, ...props }) => {
    const toneVariants = {
        cyan: "icon-view",
        navy: "icon-navy",
        indigo: "icon-edit",
        red: "icon-delete",
        green: "icon-success",
        slate: "icon-neutral"
    };
    return (
        <Button
            variant={toneVariants[tone] || "icon-view"}
            size="icon"
            icon={icon}
            title={label}
            aria-label={label}
            {...props}
        />
    );
};

export const FilterBar = ({ children, className = "" }) => (
    <div className={`card mb-5 flex flex-wrap items-end gap-3 p-4 ${className}`}>
        {children}
    </div>
);

export const FilterField = ({ label, children, className = "" }) => (
    <label className={`flex min-w-[150px] flex-1 flex-col gap-1.5 ${className}`}>
        <span className="eyebrow">{label}</span>
        {children}
    </label>
);

/* ------------------------------------------------------------
   DataTable — table inside a white card with optional footer
   ------------------------------------------------------------ */
export const DataTable = ({
    headers,
    children,
    minWidth = 700,
    footer,
    empty,
    className = "",
    tableClassName = "",
    columnWidths = []
}) => (
    <section className={`card overflow-hidden ${className}`}>
        <div className="thin-scroll overflow-x-auto">
            <table className={`w-full text-left ${tableClassName}`} style={{ minWidth }}>
                {columnWidths.length > 0 && (
                    <colgroup>
                        {columnWidths.map((width, index) => (
                            <col key={`col-${index}`} style={{ width }} />
                        ))}
                    </colgroup>
                )}
                {headers?.length > 0 && (
                    <thead className="table-head">
                        <tr>
                            {headers.map((header, index) => (
                                <th key={`${header}-${index}`} className="px-4 py-3.5">
                                    {header}
                                </th>
                            ))}
                        </tr>
                    </thead>
                )}
                <tbody className="divide-y divide-line">{children}</tbody>
            </table>
        </div>
        {empty && !children?.length ? empty : null}
        {footer && (
            <div className="border-t border-line px-5 py-3 text-xs text-muted">
                {footer}
            </div>
        )}
    </section>
);

/* ------------------------------------------------------------
   ActivityItem
   ------------------------------------------------------------ */
export const ActivityItem = ({ icon: Icon = Inbox, tone = "green", title, meta, time }) => {
    const tones = {
        green: "bg-success-soft text-heading",
        grey: "bg-bg-soft text-muted",
        steel: "bg-primary-100 text-primary",
        amber: "bg-warning-soft text-heading"
    };
    return (
        <div className="activity-item flex items-start gap-3 py-3">
            <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    tones[tone] || tones.green
                }`}
            >
                {Icon && <Icon className="h-4 w-4" strokeWidth={1.75} />}
            </span>
            <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-heading">{title}</p>
                {meta && <p className="mt-0.5 text-xs text-muted">{meta}</p>}
            </div>
            {time && <span className="shrink-0 text-xs text-muted">{time}</span>}
        </div>
    );
};

/* ------------------------------------------------------------
   Detail sections for modals
   ------------------------------------------------------------ */
export const DetailSection = ({ icon: Icon, title, tone = "steel", children }) => {
    const tones = {
        navy: "text-blue-800",
        steel: "text-deep-blue",
        cyan: "text-deep-blue",
        green: "text-royal",
        amber: "text-royal"
    };
    return (
        <div className="rounded-field border border-line p-4">
            <div className={`mb-3 flex items-center gap-2 ${tones[tone] || tones.steel}`}>
                {Icon && <Icon className="h-4 w-4" strokeWidth={1.75} />}
                <h4 className="detail-section-title">{title}</h4>
            </div>
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{children}</div>
        </div>
    );
};

export const DetailField = ({ label, value }) => (
    <div className="border-b border-line pb-2">
        <p className="field-label">{label}</p>
        <p className="field-value mt-0.5 break-words">{value ?? "—"}</p>
    </div>
);

/* ------------------------------------------------------------
   Empty / Error / Pagination
   ------------------------------------------------------------ */
export const EmptyState = ({
    title = "Nothing here yet",
    description = "New items will appear here once they are available.",
    icon: Icon = Inbox,
    action
}) => (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-bg-soft text-muted">
            <Icon className="h-7 w-7" strokeWidth={1.5} />
        </span>
        <h3 className="text-base font-semibold text-heading">{title}</h3>
        <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
        {action && <div className="mt-5">{action}</div>}
    </div>
);

export const ErrorState = ({ message, onRetry, retryLabel = "Try again" }) => (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
        <AlertCircle className="mb-3 h-8 w-8 text-danger" strokeWidth={1.5} />
        <p className="font-medium text-heading">We could not load this section.</p>
        <p className="mt-1 text-sm text-muted">{message}</p>
        {onRetry && (
            <Button variant="secondary" className="mt-4" onClick={onRetry}>
                {retryLabel}
            </Button>
        )}
    </div>
);

export const Pagination = ({ pagination, onPage }) => {
    if (!pagination || pagination.totalPages <= 1) return null;
    const { currentPage, totalPages } = pagination;

    return (
        <div className="flex items-center justify-between border-t border-line px-5 py-3">
            <p className="text-xs text-muted">
                Page {currentPage} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
                <Button
                    variant="secondary"
                    size="sm"
                    icon={ChevronLeft}
                    disabled={currentPage <= 1}
                    onClick={() => onPage(currentPage - 1)}
                >
                    Previous
                </Button>
                <Button
                    variant="secondary"
                    size="sm"
                    icon={ChevronRight}
                    iconPosition="right"
                    disabled={currentPage >= totalPages}
                    onClick={() => onPage(currentPage + 1)}
                >
                    Next
                </Button>
            </div>
        </div>
    );
};

/* ------------------------------------------------------------
   Portal layers — dialogs, drawers and dropdowns mount on <body>,
   never inside a clipped/transformed route ancestor.
   ------------------------------------------------------------ */
let scrollLockCount = 0;
let savedScrollLock = null;

/* Lock background scrolling for every overlay. Fixing the body in place works
   on iOS Safari (overflow: hidden alone does not stop touch scrolling there)
   and restoring the scroll offset avoids losing the user's place. */
const lockBodyScroll = () => {
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY || html.scrollTop || 0;
    const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);

    savedScrollLock = {
        y: scrollY,
        body: {
            overflow: body.style.overflow,
            position: body.style.position,
            top: body.style.top,
            left: body.style.left,
            right: body.style.right,
            width: body.style.width,
            paddingRight: body.style.paddingRight
        },
        html: {
            overflow: html.style.overflow,
            overscrollBehavior: html.style.overscrollBehavior,
            scrollBehavior: html.style.scrollBehavior
        }
    };

    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
};

const unlockBodyScroll = () => {
    if (!savedScrollLock) return;

    const { y, body: bodyStyles, html: htmlStyles } = savedScrollLock;
    const body = document.body;
    const html = document.documentElement;
    savedScrollLock = null;

    body.style.overflow = bodyStyles.overflow;
    body.style.position = bodyStyles.position;
    body.style.top = bodyStyles.top;
    body.style.left = bodyStyles.left;
    body.style.right = bodyStyles.right;
    body.style.width = bodyStyles.width;
    body.style.paddingRight = bodyStyles.paddingRight;
    html.style.overflow = htmlStyles.overflow;
    html.style.overscrollBehavior = htmlStyles.overscrollBehavior;

    // Jump straight back (html has scroll-behavior: smooth in the stylesheet).
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, y);
    html.style.scrollBehavior = htmlStyles.scrollBehavior;
};

const useBodyScrollLock = (active) => {
    useEffect(() => {
        if (!active) return undefined;

        if (scrollLockCount === 0) lockBodyScroll();
        scrollLockCount += 1;

        return () => {
            scrollLockCount = Math.max(0, scrollLockCount - 1);
            if (scrollLockCount === 0) unlockBodyScroll();
        };
    }, [active]);
};

/**
 * Full-viewport portal wrapper shared by modals and mobile drawers.
 * Keeps ESC, backdrop click, focus trap, animation and scroll lock in one place.
 */
export const PortalOverlay = ({
    open,
    onClose,
    children,
    className = "",
    overlayClassName = "",
    contentClassName = "",
    contentStyle,
    role = "dialog",
    ariaLabel,
    closeOnBackdrop = true,
    autoFocus = true
}) => {
    const contentRef = useRef(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useBodyScrollLock(open);

    useEffect(() => {
        if (!open) return undefined;

        const previouslyFocused = document.activeElement;

        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onCloseRef.current();
                return;
            }
            if (event.key !== "Tab" || !contentRef.current) return;

            const focusable = contentRef.current.querySelectorAll(
                'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            );
            if (!focusable.length) return;

            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", onKeyDown);
        const timer = window.setTimeout(() => {
            if (autoFocus) {
                contentRef.current?.querySelector("button, input, select, textarea")?.focus();
            }
        }, 30);

        return () => {
            document.removeEventListener("keydown", onKeyDown);
            window.clearTimeout(timer);
            if (previouslyFocused instanceof HTMLElement && document.contains(previouslyFocused)) {
                previouslyFocused.focus();
            }
        };
    }, [open, autoFocus]);

    if (!open || typeof document === "undefined") return null;

    return createPortal(
        <>
            {closeOnBackdrop && (
                <div
                    role="presentation"
                    aria-hidden="true"
                    data-overlay-backdrop="true"
                    className={`overlay-backdrop animate-fade-in ${overlayClassName}`}
                    onClick={() => onCloseRef.current()}
                />
            )}
            <div className={`app-overlay animate-fade-in ${className}`} data-app-overlay="true">
                <div
                    ref={contentRef}
                    data-overlay-content="true"
                    role={role}
                    aria-modal={role === "dialog" ? "true" : undefined}
                    aria-label={ariaLabel}
                    style={contentStyle}
                    className={`relative ${contentClassName}`}
                >
                    {children}
                </div>
            </div>
        </>,
        document.body
    );
};

/** Fixed-position dropdown portal, anchored to a real element in the page. */
export const PortalDropdown = ({
    open,
    onClose,
    anchorRef,
    align = "right",
    offset = 8,
    matchAnchorWidth = false,
    className = "",
    children
}) => {
    const dropdownRef = useRef(null);
    const [position, setPosition] = useState({ top: 0, left: 0, width: undefined, minWidth: undefined });
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useLayoutEffect(() => {
        if (!open || !anchorRef.current) return undefined;

        const update = () => {
            const anchor = anchorRef.current;
            if (!anchor) return;

            const rect = anchor.getBoundingClientRect();
            const node = dropdownRef.current;
            const width = matchAnchorWidth ? rect.width : node?.offsetWidth || rect.width;
            const height = node?.offsetHeight || 0;
            const left = align === "left"
                ? Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
                : Math.max(8, rect.right - width);
            let top = rect.bottom + offset;
            if (top + height > window.innerHeight - 8) {
                top = Math.max(8, rect.top - height - offset);
            }

            setPosition({
                top,
                left,
                width: matchAnchorWidth ? width : undefined,
                minWidth: matchAnchorWidth ? undefined : rect.width
            });
        };

        update();
        window.addEventListener("resize", update);
        window.addEventListener("scroll", update, true);
        return () => {
            window.removeEventListener("resize", update);
            window.removeEventListener("scroll", update, true);
        };
    }, [open, anchorRef, align, offset, matchAnchorWidth]);

    useEffect(() => {
        if (!open) return undefined;

        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onCloseRef.current();
            }
        };
        const onMouseDown = (event) => {
            if (dropdownRef.current?.contains(event.target)) return;
            if (anchorRef.current?.contains(event.target)) return;
            onCloseRef.current();
        };

        document.addEventListener("keydown", onKeyDown);
        document.addEventListener("mousedown", onMouseDown);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.removeEventListener("mousedown", onMouseDown);
        };
    }, [open, anchorRef]);

    if (!open || !anchorRef.current) return null;

    return createPortal(
        <div
            ref={dropdownRef}
            data-portal-dropdown="true"
            style={{
                position: "fixed",
                top: position.top,
                left: position.left,
                width: position.width,
                minWidth: position.minWidth
            }}
            className={`z-dropdown ${className}`}
        >
            {children}
        </div>,
        document.body
    );
};

/* ------------------------------------------------------------
   Modal — one reusable dialog for every panel
   ESC + overlay close, focus trap, animated entrance
   ------------------------------------------------------------ */
export const Modal = ({
    open,
    onClose,
    title,
    description,
    icon: Icon,
    footer,
    children,
    busy = false,
    size = "md",
    cancelLabel = "Cancel"
}) => {
    const widths = {
        sm: 560,
        md: 640,
        lg: 720,
        xl: 900
    };

    return (
        <PortalOverlay
            open={open}
            onClose={busy ? () => {} : onClose}
            className="flex items-center justify-center p-3 sm:p-6"
            contentClassName="modal-card z-overlay flex max-h-[92vh] w-full animate-modal-in flex-col overflow-hidden"
            contentStyle={{ maxWidth: widths[size] || widths.md }}
            role="dialog"
            ariaLabel={title}
            closeOnBackdrop={!busy}
        >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 py-5">
                <div className="flex min-w-0 items-start gap-3">
                    {Icon && (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-100 text-primary">
                            <Icon className="h-5 w-5" strokeWidth={1.75} />
                        </span>
                    )}
                    <div className="min-w-0">
                        <h2 className="text-[18px] font-bold text-heading">{title}</h2>
                        {description && (
                            <p className="mt-1 text-xs text-muted">{description}</p>
                        )}
                    </div>
                </div>
                <Button
                    variant="icon-neutral"
                    size="icon"
                    icon={X}
                    aria-label="Close"
                    disabled={busy}
                    onClick={onClose}
                />
            </div>
            <div className="thin-scroll flex-1 overflow-y-auto px-6 py-5">
                {children}
            </div>
            {footer && (
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-6 py-4">
                    <Button variant="secondary" disabled={busy} onClick={onClose}>
                        {cancelLabel}
                    </Button>
                    {footer}
                </div>
            )}
        </PortalOverlay>
    );
};

/* ------------------------------------------------------------
   Small form/layout helpers
   ------------------------------------------------------------ */
export const Field = ({
    label,
    hint,
    error,
    errorId,
    required,
    labelFor,
    children,
    className = ""
}) => (
    <div className={className}>
        {label && (
            <label className="label" htmlFor={labelFor}>
                {label}
                {required && <span className="ml-0.5 text-danger">*</span>}
            </label>
        )}
        {children}
        {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
        {error && (
            <p id={errorId} className="mt-1 text-xs text-danger">
                {error}
            </p>
        )}
    </div>
);

export const Tabs = ({ tabs, active, onChange }) => (
    <div className="thin-scroll -mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = active === tab.id;
            return (
                <Button
                    key={tab.id}
                    variant={isActive ? "primary" : "subtle"}
                    size="sm"
                    icon={Icon}
                    className="shrink-0"
                    onClick={() => onChange(tab.id)}
                >
                    {tab.label}
                </Button>
            );
        })}
    </div>
);

export const SectionHeader = ({ title, description, action }) => (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
            <h2 className="text-lg font-bold text-heading">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {action}
    </div>
);

export const Avatar = ({ name = "", size = "md", src = "", onLoad, onError }) => {
    const sizes = {
        sm: "h-8 w-8 text-xs",
        md: "h-10 w-10 text-sm",
        lg: "h-14 w-14 text-lg"
    };
    const [imageError, setImageError] = useState(false);

    useEffect(() => {
        setImageError(false);
    }, [src]);

    const showImage = typeof src === "string" && src.trim() !== "" && !imageError;

    return (
        <span
            className={`flex shrink-0 items-center justify-center rounded-full bg-brand-gradient font-bold text-white ${sizes[size]}`}
        >
            {showImage ? (
                <img
                    loading="lazy"
                    decoding="async"
                    src={src}
                    alt={name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-full object-cover"
                    onLoad={onLoad}
                    onError={(event) => {
                        setImageError(true);
                        onError?.(event);
                    }}
                />
            ) : (
                initials(name)
            )}
        </span>
    );
};

export const ConfirmButton = ({
    onConfirm,
    label = "Delete",
    variant = "danger",
    size = "sm",
    className = ""
}) => {
    const [confirming, setConfirming] = useState(false);

    if (!confirming) {
        return (
            <Button variant={variant} size={size} className={className} onClick={() => setConfirming(true)}>
                {label}
            </Button>
        );
    }

    return (
        <span className="inline-flex items-center gap-1.5">
            <Button
                variant="danger"
                size="sm"
                onClick={() => {
                    onConfirm();
                    setConfirming(false);
                }}
            >
                Confirm
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setConfirming(false)}>
                Cancel
            </Button>
        </span>
    );
};
