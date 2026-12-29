import { useEffect, useRef, useState } from "react";
import {
    CalendarDays,
    Check,
    ChevronDown,
    Mic2,
    Plus
} from "lucide-react";

import Button from "../../../../components/Button";
import { PortalDropdown } from "../../../../components/Ui";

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
    const label = loading
        ? "Loading expos\u2026"
        : selected?.title || (expos.length ? "Select an expo" : "No expos yet");
    const disabled = loading || expos.length === 0;

    useEffect(() => {
        if (!open) return undefined;
        const timer = window.setTimeout(() => {
            listRef.current
                ?.querySelector('[role="option"][aria-selected="true"]')
                ?.focus?.();
        }, 30);
        return () => window.clearTimeout(timer);
    }, [open]);

    useEffect(() => {
        if (disabled) setOpen(false);
    }, [disabled]);

    const choose = (value) => {
        onChange?.(value);
        setOpen(false);
    };

    const handleKeyDown = (event) => {
        if (!listRef.current) return;
        const options = Array.from(
            listRef.current.querySelectorAll('[role="option"]')
        );
        if (!options.length) return;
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
        <div className="relative w-full min-w-0 sm:w-[240px]">
            <button
                ref={anchorRef}
                type="button"
                className="input flex !py-2.5 items-center gap-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => setOpen((value) => !value)}
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label="Select expo"
                title={label}
            >
                <CalendarDays
                    className="h-4 w-4 shrink-0 text-violet"
                    strokeWidth={1.75}
                    aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-heading">
                    {label}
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

const SessionsHeader = ({
    expos = [],
    expoId,
    onExpoChange,
    exposLoading = false,
    exposError,
    speakersLoading = false,
    canAddSpeaker = false,
    canAddSession = false,
    onAddSpeaker,
    onAddSession
}) => {
    const sessionDisabledReason = !expoId
        ? "Select an expo first"
        : speakersLoading
          ? "Loading speakers\u2026"
          : !canAddSession
            ? "Add a speaker before scheduling a session"
            : "Add a session";

    return (
        <header className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                    Organizer workspace
                </p>
                <h1 className="mt-1 text-2xl font-extrabold text-heading">
                    Speakers &amp; sessions
                </h1>
                <p className="mt-1 text-sm text-muted">
                    Plan your agenda, manage speakers and track session
                    registrations.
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
                        onClick={onAddSession}
                        disabled={!canAddSession}
                        title={sessionDisabledReason}
                        fullWidth
                        className="sm:!w-auto"
                    >
                        Add session
                    </Button>
                    <Button
                        variant="secondary"
                        icon={Mic2}
                        onClick={onAddSpeaker}
                        disabled={!canAddSpeaker}
                        title={
                            canAddSpeaker
                                ? "Add a speaker"
                                : "Select an expo first"
                        }
                        fullWidth
                        className="sm:!w-auto"
                    >
                        Add speaker
                    </Button>
                </div>

                {exposError && (
                    <p className="w-full text-xs text-danger sm:basis-full">
                        {exposError.message}
                    </p>
                )}
            </div>
        </header>
    );
};

export default SessionsHeader;
