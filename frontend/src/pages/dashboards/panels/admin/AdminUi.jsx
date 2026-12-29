import { useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    ArrowDown,
    ArrowUp,
    ChevronsUpDown,
    Download,
    FileSpreadsheet,
    FileText,
    MoreHorizontal,
    X
} from "lucide-react";

import Button from "../../../../components/Button";
import { Modal, PortalDropdown, PortalOverlay } from "../../../../components/Ui";

/* ============================================================
   Shared admin workspace primitives.
   Reuses Button + PortalDropdown/PortalOverlay/Modal from Ui so focus
   traps, ESC handling, scroll-locking and body portals stay identical.
   ============================================================ */

const handleMenuKeys = (event, anchorRef, close) => {
    const items = Array.from(
        event.currentTarget.querySelectorAll('[role="menuitem"]:not([disabled])')
    );

    if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
        anchorRef.current?.querySelector("button")?.focus();
        return;
    }

    if (!items.length) return;
    const currentIndex = items.indexOf(document.activeElement);

    if (event.key === "ArrowDown") {
        event.preventDefault();
        items[(currentIndex + 1) % items.length].focus();
    } else if (event.key === "ArrowUp") {
        event.preventDefault();
        items[(currentIndex - 1 + items.length) % items.length].focus();
    } else if (event.key === "Home") {
        event.preventDefault();
        items[0].focus();
    } else if (event.key === "End") {
        event.preventDefault();
        items[items.length - 1].focus();
    }
};

const useMenuFocus = (open, menuRef) => {
    useEffect(() => {
        if (!open) return undefined;
        const timer = window.setTimeout(() => {
            menuRef.current
                ?.querySelector('[role="menuitem"]:not([disabled])')
                ?.focus?.();
        }, 0);
        return () => window.clearTimeout(timer);
    }, [open, menuRef]);
};

/* ---------- Consistent filter grid ---------- */

export const FilterField = ({ label, children, className = "" }) => (
    <label className={`block min-w-0 ${className}`}>
        <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
        {children}
    </label>
);

/* The label spacer keeps the control on the same row as FilterField labels;
   the button is matched to the 42px .input height so it lines up top and
   bottom with neighbouring inputs/selects in every workspace. */
export const FilterAction = ({ children, className = "" }) => (
    <div className={`min-w-0 [&>button]:min-h-[42px] ${className}`}>
        <span className="mb-1 block text-xs font-medium text-muted" aria-hidden="true">
            &nbsp;
        </span>
        {children}
    </div>
);

export const FilterBar = ({ children, className = "" }) => (
    <div
        className={`grid items-end gap-3 border-b border-slate-100 p-4 md:grid-cols-2 xl:grid-cols-6 ${className}`}
    >
        {children}
    </div>
);

/* ---------- Export menu: Excel (.xlsx) primary, CSV secondary ---------- */

export const ExportMenu = ({
    onExport,
    exporting = false,
    disabled = false,
    label = "Export",
    align = "right",
    disabledTitle = "Nothing available to export"
}) => {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef(null);
    const menuRef = useRef(null);
    useMenuFocus(open, menuRef);

    const close = () => setOpen(false);
    const choose = (format) => {
        setOpen(false);
        onExport?.(format);
    };

    const itemClass =
        "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-slate-700 outline-none transition hover:bg-lavender focus-visible:bg-lavender focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet";

    return (
        <span className="inline-flex" ref={anchorRef} data-export-menu="true">
            <Button
                variant="secondary"
                size="sm"
                icon={Download}
                loading={exporting}
                disabled={disabled || exporting}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`${label} options`}
                title={disabled ? disabledTitle : `${label} options`}
                onClick={() => setOpen((value) => !value)}
                onKeyDown={(event) => {
                    if (event.key === "ArrowDown") {
                        event.preventDefault();
                        setOpen(true);
                    }
                }}
            >
                {exporting ? "Exporting…" : label}
            </Button>

            <PortalDropdown
                open={open}
                onClose={close}
                anchorRef={anchorRef}
                align={align}
                className="z-dropdown"
            >
                <div
                    ref={menuRef}
                    role="menu"
                    aria-label={`${label} options`}
                    className="min-w-[230px] overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-xl"
                    onKeyDown={(event) => handleMenuKeys(event, anchorRef, close)}
                >
                    <button
                        type="button"
                        role="menuitem"
                        className={itemClass}
                        onClick={() => choose("xlsx")}
                    >
                        <FileSpreadsheet className="h-4 w-4 shrink-0 text-royal" aria-hidden="true" />
                        <span className="flex min-w-0 flex-col">
                            <span className="font-semibold text-heading">Export Excel</span>
                            <span className="text-[11px] font-normal text-muted">.xlsx workbook</span>
                        </span>
                    </button>
                    <button
                        type="button"
                        role="menuitem"
                        className={itemClass}
                        onClick={() => choose("csv")}
                    >
                        <FileText className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                        <span className="flex min-w-0 flex-col">
                            <span>Export CSV</span>
                            <span className="text-[11px] font-normal text-muted">.csv, UTF-8</span>
                        </span>
                    </button>
                </div>
            </PortalDropdown>
        </span>
    );
};

/* ---------- Row "⋯" actions menu ---------- */

export const RowActionsMenu = ({ label = "More actions", actions = [], align = "right" }) => {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef(null);
    const menuRef = useRef(null);
    useMenuFocus(open, menuRef);

    if (!actions.length) return null;

    const close = () => setOpen(false);
    const runAction = (action) => {
        if (action.disabled) return;
        setOpen(false);
        action.onSelect?.();
    };

    return (
        <span
            className="inline-flex"
            ref={anchorRef}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
        >
            <Button
                variant="icon-neutral"
                size="icon"
                icon={MoreHorizontal}
                aria-label={label}
                title={label}
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={(event) => {
                    event.stopPropagation();
                    setOpen((value) => !value);
                }}
                onKeyDown={(event) => {
                    if (event.key === "ArrowDown") {
                        event.preventDefault();
                        event.stopPropagation();
                        setOpen(true);
                    }
                }}
            />

            <PortalDropdown
                open={open}
                onClose={close}
                anchorRef={anchorRef}
                align={align}
                className="z-dropdown"
            >
                <div
                    ref={menuRef}
                    role="menu"
                    aria-label={label}
                    className="min-w-[190px] overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-xl"
                    onKeyDown={(event) => {
                        event.stopPropagation();
                        handleMenuKeys(event, anchorRef, close);
                    }}
                >
                    {actions.map((action) => {
                        const Icon = action.icon;
                        return (
                            <button
                                key={action.key}
                                type="button"
                                role="menuitem"
                                disabled={action.disabled}
                                title={action.title || undefined}
                                onClick={() => runAction(action)}
                                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet ${
                                    action.disabled
                                        ? "cursor-not-allowed text-slate-400 opacity-45"
                                        : action.danger
                                            ? "text-red-600 hover:bg-red-50 focus-visible:bg-red-50"
                                            : "text-slate-700 hover:bg-lavender focus-visible:bg-lavender"
                                }`}
                            >
                                {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                                <span className="truncate">{action.label}</span>
                                {action.hint && (
                                    <span className="ml-auto shrink-0 text-[10px] text-slate-400">
                                        {action.hint}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </PortalDropdown>
        </span>
    );
};

/* ---------- Sortable table header button ---------- */

export const SortHeader = ({ label, active = false, direction = "asc", onSort }) => {
    const Icon = !active
        ? ChevronsUpDown
        : direction === "desc"
          ? ArrowDown
          : ArrowUp;

    return (
        <button
            type="button"
            onClick={() => onSort?.()}
            aria-label={`Sort by ${label}${active ? `, currently ${direction === "desc" ? "descending" : "ascending"}` : ""}`}
            title={`Sort by ${label}`}
            className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 transition hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet"
        >
            {label}
            <Icon
                className={`h-3.5 w-3.5 shrink-0 ${active ? "text-royal" : "opacity-60"}`}
                aria-hidden="true"
            />
        </button>
    );
};

/* ---------- Confirmation dialog (reuses Modal) ---------- */

export const ConfirmDialog = ({
    open,
    onClose,
    title,
    description,
    children,
    confirmLabel = "Confirm",
    confirmVariant = "primary",
    cancelLabel = "Cancel",
    onConfirm,
    busy = false,
    disabled = false,
    icon
}) => (
    <Modal
        open={open}
        onClose={onClose}
        title={title}
        description={description}
        icon={icon}
        busy={busy}
        cancelLabel={cancelLabel}
        footer={
            <Button
                variant={confirmVariant}
                onClick={onConfirm}
                loading={busy}
                disabled={disabled || busy}
            >
                {busy ? "Saving…" : confirmLabel}
            </Button>
        }
    >
        {children}
    </Modal>
);

/* ---------- Side drawer (reuses PortalOverlay) ---------- */

export const SideDrawer = ({ open, onClose, title, description, children, footer }) => (
    <PortalOverlay
        open={open}
        onClose={onClose}
        className="flex justify-end"
        contentClassName="flex h-full w-full max-w-md flex-col overflow-hidden border-l border-line bg-white shadow-2xl sm:max-w-lg"
        role="dialog"
        ariaLabel={title}
    >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div className="min-w-0">
                <h2 className="text-base font-bold text-heading">{title}</h2>
                {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
            </div>
            <Button
                variant="icon-neutral"
                size="icon"
                icon={X}
                aria-label="Close details"
                onClick={onClose}
            />
        </div>
        <div className="thin-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">
                {footer}
            </div>
        )}
    </PortalOverlay>
);

export const WarningNote = ({ children, className = "" }) => (
    <div
        role="note"
        className={`flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 ${className}`}
    >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{children}</span>
    </div>
);
