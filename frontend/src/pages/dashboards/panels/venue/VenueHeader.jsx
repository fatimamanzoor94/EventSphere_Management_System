import { useEffect, useRef, useState } from "react";
import {
    Building2,
    CalendarDays,
    Check,
    ChevronDown,
    FileSpreadsheet,
    FileText,
    MoreHorizontal,
    Plus,
    RefreshCw
} from "lucide-react";

import Button from "../../../../components/Button";
import { PortalDropdown } from "../../../../components/Ui";
import { MenuItem, VenueDropdownMenu } from "./VenueMenu";
import { friendlyError } from "../shared";

const ExpoSelector = ({
    expos = [],
    expoId,
    onChange,
    loading = false
}) => {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef(null);
    const listRef = useRef(null);
    const selected = expos.find((expo) => expo._id === expoId);
    const label = expoId ? selected?.title || "Selected expo" : "All expos";

    useEffect(() => {
        if (!open) return undefined;
        const timer = window.setTimeout(() => {
            listRef.current
                ?.querySelector('[role="option"][aria-selected="true"]')
                ?.focus?.();
        }, 30);
        return () => window.clearTimeout(timer);
    }, [open]);

    const choose = (value) => {
        onChange?.(value);
        setOpen(false);
    };

    const handleKeyDown = (event) => {
        if (!listRef.current) return;
        const options = Array.from(
            listRef.current.querySelectorAll('[role="option"]')
        );
        const index = options.indexOf(document.activeElement);

        if (event.key === "ArrowDown") {
            event.preventDefault();
            options[(index + 1) % options.length]?.focus();
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            options[(index - 1 + options.length) % options.length]?.focus();
        } else if (event.key === "Home") {
            event.preventDefault();
            options[0]?.focus();
        } else if (event.key === "End") {
            event.preventDefault();
            options[options.length - 1]?.focus();
        } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            anchorRef.current?.focus?.();
        }
    };

    return (
        <div className="relative w-full min-w-0 lg:w-[220px]">
            <button
                ref={anchorRef}
                type="button"
                className="input flex !py-2.5 items-center gap-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => setOpen((value) => !value)}
                disabled={loading}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label="Filter by expo"
                title={label}
            >
                <CalendarDays
                    className="h-4 w-4 shrink-0 text-violet"
                    strokeWidth={1.75}
                    aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-heading">
                    {loading ? "Loading expos…" : label}
                </span>
                <ChevronDown
                    className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                        open ? "rotate-180" : ""
                    }`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                />
            </button>

            <PortalDropdown
                open={open}
                onClose={() => setOpen(false)}
                anchorRef={anchorRef}
                align="left"
                offset={6}
                matchAnchorWidth
                className="overflow-hidden rounded-field border border-line bg-white shadow-lift"
            >
                <div
                    ref={listRef}
                    role="listbox"
                    aria-label="Expos"
                    onKeyDown={handleKeyDown}
                    className="thin-scroll max-h-72 overflow-y-auto py-1"
                >
                    <button
                        type="button"
                        role="option"
                        aria-selected={!expoId}
                        onClick={() => choose("")}
                        className={`flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors ${
                            !expoId
                                ? "bg-lavender text-royal"
                                : "text-text hover:bg-ice hover:text-royal"
                        }`}
                    >
                        <span className="min-w-0 flex-1">All expos</span>
                        {!expoId && (
                            <Check
                                className="h-4 w-4 shrink-0"
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                        )}
                    </button>
                    {expos.map((expo) => {
                        const active = expoId === expo._id;
                        return (
                            <button
                                key={expo._id}
                                type="button"
                                role="option"
                                aria-selected={active}
                                onClick={() => choose(expo._id)}
                                title={expo.title}
                                className={`flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors ${
                                    active
                                        ? "bg-lavender text-royal"
                                        : "text-text hover:bg-ice hover:text-royal"
                                }`}
                            >
                                <span className="min-w-0 flex-1 truncate">
                                    {expo.title}
                                </span>
                                {active && (
                                    <Check
                                        className="h-4 w-4 shrink-0"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
            </PortalDropdown>
        </div>
    );
};

const VenueHeader = ({
    expos = [],
    expoId,
    onExpoChange,
    exposLoading = false,
    exposError,
    onAddBooth,
    onAddHall,
    canAddBooth = true,
    canAddHall = true,
    onExport,
    onExportCsv,
    exporting = false,
    onRefresh,
    refreshing = false
}) => {
    const [moreOpen, setMoreOpen] = useState(false);
    const moreRef = useRef(null);
    const triggerExport = onExport || onExportCsv;

    return (
        <header className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                    Organizer workspace
                </p>
                <h1 className="mt-1 text-2xl font-extrabold text-heading">
                    Halls &amp; booths
                </h1>
                <p className="mt-1 text-sm text-muted">
                    Manage halls, booths and availability for your expos.
                </p>
            </div>

            <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:w-auto xl:justify-end">
                <ExpoSelector
                    expos={expos}
                    expoId={expoId}
                    onChange={onExpoChange}
                    loading={exposLoading}
                />

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                    <Button
                        variant="primary"
                        icon={Plus}
                        onClick={onAddBooth}
                        disabled={!canAddBooth}
                        title={
                            canAddBooth
                                ? "Add a booth"
                                : "Create a hall first, then add a booth"
                        }
                        fullWidth
                        className="sm:!w-auto"
                    >
                        Add booth
                    </Button>

                    <div className="flex items-center gap-2">
                        <Button
                            variant="secondary"
                            icon={Building2}
                            onClick={onAddHall}
                            disabled={!canAddHall}
                            title={
                                canAddHall
                                    ? "Add a hall"
                                    : "Create an expo first"
                            }
                            className="flex-1 sm:flex-none"
                        >
                            Add hall
                        </Button>

                        <span ref={moreRef} className="inline-flex">
                            <Button
                                variant="icon-neutral"
                                size="icon"
                                icon={MoreHorizontal}
                                className="!h-10 !w-10"
                                onClick={() => setMoreOpen((value) => !value)}
                                aria-label="More actions"
                                aria-haspopup="menu"
                                aria-expanded={moreOpen}
                                title="More actions"
                            />
                        </span>
                    </div>
                </div>

                {exposError && (
                    <p className="w-full text-xs text-danger sm:basis-full">
                        {friendlyError(exposError, "We could not load your expos.")}
                    </p>
                )}
            </div>

            <VenueDropdownMenu
                open={moreOpen}
                onClose={() => setMoreOpen(false)}
                anchorRef={moreRef}
                align="right"
                ariaLabel="More venue actions"
                className="w-52"
            >
                <MenuItem
                    icon={FileSpreadsheet}
                    disabled={exporting || !triggerExport}
                    onClick={() => {
                        setMoreOpen(false);
                        triggerExport?.("xlsx");
                    }}
                >
                    {exporting ? "Exporting…" : "Export Excel (.xlsx)"}
                </MenuItem>
                <MenuItem
                    icon={FileText}
                    disabled={exporting || !triggerExport}
                    onClick={() => {
                        setMoreOpen(false);
                        triggerExport?.("csv");
                    }}
                >
                    Export CSV (.csv)
                </MenuItem>
                <MenuItem
                    icon={RefreshCw}
                    disabled={refreshing}
                    onClick={() => {
                        setMoreOpen(false);
                        onRefresh?.();
                    }}
                >
                    {refreshing ? "Refreshing…" : "Refresh"}
                </MenuItem>
            </VenueDropdownMenu>
        </header>
    );
};

export default VenueHeader;
