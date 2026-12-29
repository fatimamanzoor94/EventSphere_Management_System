import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
    AlertCircle,
    Check,
    ChevronLeft,
    ChevronRight,
    Copy,
    RotateCcw,
    Search,
    X
} from "lucide-react";

import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import useDebouncedValue from "../../../../hooks/useDebouncedValue";
import { useToast } from "../../../../context/ToastContext";
import Button from "../../../../components/Button";
import { EmptyState, ErrorState } from "../../../../components/Ui";
import { exportViaEndpoint } from "../../../../utils/exportDownload";
import { formatDateTime } from "../../../../utils/format";
import { PanelIntro, ResponsiveTable } from "../shared";
import ActivityDetailsDrawer from "./ActivityDetailsDrawer";
import { ExportMenu } from "./AdminUi";
import {
    ACTIVITY_LIMITS,
    buildActivityApiParams,
    buildActivityExportParams,
    buildActivitySearchParams,
    entityTypeLabel,
    formatDateOnly,
    getActionMeta,
    getPageItems,
    hasMetadata,
    readActivityQuery,
    shortenId
} from "./activityUtils";

/* ============================================================
   Small display pieces
   ============================================================ */

const ActionBadge = ({ action }) => {
    const meta = getActionMeta(action);
    return (
        <span
            className={`badge gap-1.5 whitespace-nowrap normal-case tracking-normal ${meta.category.badge}`}
            title={`${meta.category.label}: ${meta.label} (${meta.raw || "unknown"})`}
        >
            <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.category.dot}`}
                aria-hidden="true"
            />
            <span className="sr-only">{meta.category.label}: </span>
            {meta.label}
        </span>
    );
};

const EntityLine = ({ log, copiedId, onCopy }) => {
    const typeLabel = entityTypeLabel(log.entityType);
    const entityId = String(log.entityId || "");

    if (!typeLabel && !entityId) {
        return (
            <p className="mt-1 text-xs text-muted">
                <span aria-hidden="true">—</span>
                <span className="sr-only">No related entity</span>
            </p>
        );
    }

    const isCopied = copiedId === entityId;

    return (
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted">
            {typeLabel && (
                <span className="font-medium text-slate-600">{typeLabel}</span>
            )}
            {typeLabel && entityId && (
                <span className="sr-only">, </span>
            )}
            {typeLabel && entityId && (
                <span aria-hidden="true">·</span>
            )}
            {entityId && (
                <span className="inline-flex min-w-0 items-center gap-1">
                    <span
                        className="font-mono text-[11px] text-slate-600"
                        title={`Full entity ID: ${entityId}`}
                    >
                        {shortenId(entityId)}
                    </span>
                    <button
                        type="button"
                        onClick={() => onCopy(entityId)}
                        aria-label={
                            isCopied
                                ? "Entity ID copied"
                                : `Copy full entity ID ${entityId}`
                        }
                        title={isCopied ? "Copied" : "Copy full ID"}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-bg-soft hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet"
                    >
                        {isCopied ? (
                            <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                        ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                    </button>
                </span>
            )}
        </div>
    );
};

const ActorBlock = ({ log }) => {
    const actor = log.actor && typeof log.actor === "object" ? log.actor : null;
    if (!actor) {
        return <p className="text-xs font-medium text-muted">System</p>;
    }
    return (
        <div className="min-w-0 max-w-[240px]">
            <p
                className="truncate text-[13px] font-semibold text-heading"
                title={actor.fullName || "Unknown user"}
            >
                {actor.fullName || "Unknown user"}
            </p>
            {actor.email && (
                <p className="truncate text-xs text-muted" title={actor.email}>
                    {actor.email}
                </p>
            )}
        </div>
    );
};

const DetailsTrigger = ({ log, onOpen }) => {
    if (!hasMetadata(log.metadata)) {
        return (
            <span className="inline-flex items-center text-xs text-muted" title="No metadata recorded">
                <span aria-hidden="true">—</span>
                <span className="sr-only">No metadata recorded</span>
            </span>
        );
    }
    return (
        <button
            type="button"
            onClick={onOpen}
            aria-haspopup="dialog"
            aria-label={`View details for ${getActionMeta(log.action).label}`}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-none text-primary transition-colors hover:bg-primary-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet focus-visible:ring-offset-2"
        >
            View details
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
    );
};

const DescriptionText = ({ log }) =>
    log.description ? (
        <p className="break-words text-[13px] leading-6 text-text">{log.description}</p>
    ) : (
        <p className="text-[13px] leading-6 text-muted">
            <span aria-hidden="true">—</span>
            <span className="sr-only">No description recorded</span>
        </p>
    );

const TableSkeleton = ({ rows = 6 }) => (
    <div role="status" aria-live="polite" className="p-4 sm:p-5">
        <span className="sr-only">Loading activity log…</span>
        <div aria-hidden="true" className="animate-pulse space-y-4">
            {Array.from({ length: rows }).map((_, index) => (
                <div
                    key={index}
                    className="flex flex-col gap-2.5 rounded-field border border-line/70 p-3 md:flex-row md:items-center md:gap-5 md:border-0 md:p-0"
                >
                    <span className="h-5 w-36 shrink-0 rounded-full bg-slate-200/80" />
                    <div className="flex-1 space-y-2">
                        <span className="block h-3 w-4/5 rounded-full bg-slate-200/80" />
                        <span className="block h-2.5 w-1/3 rounded-full bg-slate-200/60" />
                    </div>
                    <div className="flex shrink-0 items-center gap-4">
                        <span className="h-3 w-24 rounded-full bg-slate-200/70" />
                        <span className="h-3 w-28 rounded-full bg-slate-200/70" />
                        <span className="hidden h-6 w-24 rounded-full bg-slate-200/60 lg:block" />
                    </div>
                </div>
            ))}
        </div>
    </div>
);

const ActivityPagination = ({ pagination, onPage }) => {
    const totalPages = Number(pagination?.totalPages) || 0;
    const currentPage = Number(pagination?.currentPage) || 1;
    if (totalPages <= 1) return null;

    const pageItems = getPageItems(currentPage, totalPages);
    const pageButton =
        "inline-flex h-8 min-w-[32px] items-center justify-center rounded-full px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet focus-visible:ring-offset-2";

    return (
        <nav
            aria-label="Activity log pagination"
            className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
            <p className="text-xs text-muted">
                Page <span className="font-semibold text-heading">{currentPage}</span> of{" "}
                <span className="font-semibold text-heading">{totalPages}</span>
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
                <Button
                    variant="secondary"
                    size="sm"
                    icon={ChevronLeft}
                    disabled={currentPage <= 1}
                    onClick={() => onPage(currentPage - 1)}
                >
                    Previous
                </Button>
                <div className="flex items-center gap-1" role="group" aria-label="Page numbers">
                    {pageItems.map((item, index) =>
                        item === "ellipsis" ? (
                            <span
                                key={`ellipsis-${index}`}
                                className="px-1 text-xs text-muted"
                                aria-hidden="true"
                            >
                                …
                            </span>
                        ) : (
                            <button
                                key={item}
                                type="button"
                                onClick={() => onPage(item)}
                                aria-label={`Go to page ${item}`}
                                aria-current={item === currentPage ? "page" : undefined}
                                className={`${pageButton} ${
                                    item === currentPage
                                        ? "bg-grad-primary text-white shadow-pill"
                                        : "border border-line bg-white text-text hover:bg-bg-soft"
                                }`}
                            >
                                {item}
                            </button>
                        )
                    )}
                </div>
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
        </nav>
    );
};

/* ============================================================
   Admin Activity panel
   ============================================================ */

export const AdminActivityPanel = () => {
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const query = useMemo(() => readActivityQuery(searchParams), [searchParams]);

    const [actorDraft, setActorDraft] = useState(query.actor);
    const debouncedActor = useDebouncedValue(actorDraft, 400);

    const [selectedLog, setSelectedLog] = useState(null);
    const [copiedId, setCopiedId] = useState(null);
    const copyResetRef = useRef(null);
    const [exporting, setExporting] = useState(false);

    // Keep the input in sync when the URL changes (back/forward, clear, chips).
    useEffect(() => {
        setActorDraft(query.actor);
    }, [query.actor]);

    // Push the debounced actor search into the URL.
    useEffect(() => {
        const term = debouncedActor.trim();
        if (term === query.actor) return;
        const next = { ...query, actor: term, page: 1 };
        setSearchParams(buildActivitySearchParams(next), { replace: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedActor]);

    useEffect(
        () => () => {
            if (copyResetRef.current) window.clearTimeout(copyResetRef.current);
        },
        []
    );

    const patchQuery = (patch, { resetPage = true } = {}) => {
        const next = { ...query, ...patch };
        if (resetPage) next.page = 1;
        setSearchParams(buildActivitySearchParams(next));
    };

    const dateError =
        query.from && query.to && query.from > query.to
            ? "From date cannot be after the To date."
            : "";

    const apiParamsString = useMemo(
        () => buildActivityApiParams(query).toString(),
        [query]
    );

    const activity = useAsync(
        () =>
            dateError
                ? Promise.resolve(null)
                : http.get(`/admin/activity-logs?${apiParamsString}`),
        [apiParamsString, dateError]
    );

    const options = useAsync(
        () =>
            Promise.all([
                http.get("/admin/activity-logs/actions"),
                http.get("/admin/activity-logs/entity-types")
            ]).then(([actionsResult, entityTypesResult]) => ({
                actions: actionsResult?.actions || [],
                entityTypes: entityTypesResult?.entityTypes || []
            })),
        []
    );

    const actionOptions = useMemo(() => {
        const list = options.data?.actions || [];
        return query.action && !list.includes(query.action)
            ? [query.action, ...list]
            : list;
    }, [options.data, query.action]);

    const entityTypeOptions = useMemo(() => {
        const list = options.data?.entityTypes || [];
        return query.entityType && !list.includes(query.entityType)
            ? [query.entityType, ...list]
            : list;
    }, [options.data, query.entityType]);

    // Clamp stale/out-of-range pages once the server reports the real count.
    useEffect(() => {
        if (!activity.data || activity.loading || dateError) return;
        const total = Number(activity.data.total) || 0;
        const totalPages = Number(activity.data.pagination?.totalPages) || 0;
        if (total > 0 && totalPages > 0 && query.page > totalPages) {
            setSearchParams(
                buildActivitySearchParams({ ...query, page: totalPages }),
                { replace: true }
            );
        } else if (total === 0 && query.page > 1) {
            setSearchParams(buildActivitySearchParams({ ...query, page: 1 }), {
                replace: true
            });
        }
    }, [activity.data, activity.loading, dateError, query, setSearchParams]);

    const logs = dateError ? [] : activity.data?.logs || [];
    const total = dateError ? 0 : Number(activity.data?.total) || 0;
    const pagination =
        activity.data?.pagination || {
            currentPage: query.page,
            limit: query.limit,
            totalPages: 0
        };
    const currentPage = Number(pagination.currentPage) || query.page;
    const pageLimit = Number(pagination.limit) || query.limit;
    const start = total === 0 ? 0 : (currentPage - 1) * pageLimit + 1;
    const end = total === 0 ? 0 : Math.min(currentPage * pageLimit, total);

    const hasFilters = Boolean(
        query.action || query.entityType || query.actor || query.from || query.to
    );
    const hasPendingActor = actorDraft.trim() !== query.actor;
    const canClear = hasFilters || hasPendingActor;
    const showSkeleton =
        !dateError &&
        !activity.error &&
        (activity.loading || (!activity.data && !activity.error));

    const activeChips = [];
    if (query.action) {
        activeChips.push({
            key: "action",
            label: `Action: ${getActionMeta(query.action).label}`
        });
    }
    if (query.entityType) {
        activeChips.push({
            key: "entityType",
            label: `Entity: ${entityTypeLabel(query.entityType)}`
        });
    }
    if (query.actor) {
        activeChips.push({ key: "actor", label: `Actor: ${query.actor}` });
    }
    if (query.from) {
        activeChips.push({
            key: "from",
            label: `From: ${formatDateOnly(query.from)}`
        });
    }
    if (query.to) {
        activeChips.push({ key: "to", label: `To: ${formatDateOnly(query.to)}` });
    }

    const clearFilters = () => {
        setActorDraft("");
        setSearchParams(
            buildActivitySearchParams({
                action: "",
                entityType: "",
                actor: "",
                from: "",
                to: "",
                limit: query.limit,
                page: 1
            })
        );
    };

    const removeFilter = (key) => {
        if (key === "actor") setActorDraft("");
        patchQuery({ [key]: "" });
    };

    const goToPage = (page) => {
        if (!Number.isFinite(page) || page < 1 || page === query.page) return;
        patchQuery({ page }, { resetPage: false });
    };

    const copyEntityId = async (entityId) => {
        const legacyCopy = () => {
            const textarea = document.createElement("textarea");
            textarea.value = entityId;
            textarea.setAttribute("readonly", "");
            textarea.setAttribute("aria-hidden", "true");
            textarea.style.position = "fixed";
            textarea.style.top = "0";
            textarea.style.left = "-9999px";
            textarea.style.opacity = "0";
            document.body.appendChild(textarea);
            const previouslyFocused = document.activeElement;
            textarea.focus();
            textarea.select();
            textarea.setSelectionRange(0, textarea.value.length);
            let copied = false;
            try {
                copied = document.execCommand("copy");
            } finally {
                textarea.remove();
                if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
            }
            return copied;
        };

        try {
            let copied = false;
            if (navigator.clipboard?.writeText) {
                let timer;
                try {
                    await Promise.race([
                        navigator.clipboard.writeText(entityId),
                        new Promise((_, reject) => {
                            timer = window.setTimeout(
                                () => reject(new Error("Clipboard request timed out.")),
                                800
                            );
                        })
                    ]);
                    copied = true;
                } catch {
                    copied = false;
                } finally {
                    if (timer) window.clearTimeout(timer);
                }
            }
            // Fall back to execCommand when the async Clipboard API is blocked or unavailable.
            if (!copied) copied = legacyCopy();
            if (!copied) throw new Error("Copy command failed.");

            setCopiedId(entityId);
            if (copyResetRef.current) window.clearTimeout(copyResetRef.current);
            copyResetRef.current = window.setTimeout(() => setCopiedId(null), 1800);
            toast.success("Entity ID copied.");
        } catch {
            toast.error("Could not copy the entity ID. Select it and copy manually.");
        }
    };

    const handleExport = async (format) => {
        if (dateError) {
            toast.error(dateError);
            return;
        }
        if (exporting) return;
        setExporting(true);
        try {
            await exportViaEndpoint({
                url: "/admin/activity-logs/export",
                params: Object.fromEntries(
                    buildActivityExportParams(query).entries()
                ),
                format,
                fallbackName: "activity-logs"
            });
            toast.success(
                format === "csv"
                    ? "Activity log exported as CSV."
                    : "Activity log exported as Excel (.xlsx)."
            );
        } catch (err) {
            toast.error(err.message || "Could not export activity logs.");
        } finally {
            setExporting(false);
        }
    };

    const resultsContent = dateError ? (
        "Date range needs attention"
    ) : activity.error ? (
        "Could not load activity"
    ) : showSkeleton ? (
        "Loading activity…"
    ) : (
        <>
            Showing{" "}
            <span className="font-semibold text-heading">
                {start}–{end}
            </span>{" "}
            of <span className="font-semibold text-heading">{total}</span>
        </>
    );

    return (
        <>
            <PanelIntro
                title="Activity log"
                description="Trace administrative actions and platform events across the platform."
                action={
                    <ExportMenu
                        onExport={handleExport}
                        exporting={exporting}
                        disabled={Boolean(dateError)}
                        disabledTitle={dateError || undefined}
                        label="Export"
                    />
                }
            />

            <div className="card relative overflow-hidden">
                <div className="border-b border-line p-4 sm:p-5">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.15fr)_minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.85fr)]">
                        <label className="block min-w-0" htmlFor="activity-action-filter">
                            <span className="label">Action</span>
                            <select
                                id="activity-action-filter"
                                className="input"
                                value={query.action}
                                onChange={(event) =>
                                    patchQuery({ action: event.target.value })
                                }
                            >
                                <option value="">All actions</option>
                                {actionOptions.map((actionValue) => (
                                    <option key={actionValue} value={actionValue}>
                                        {getActionMeta(actionValue).label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="block min-w-0" htmlFor="activity-entity-filter">
                            <span className="label">Entity type</span>
                            <select
                                id="activity-entity-filter"
                                className="input"
                                value={query.entityType}
                                onChange={(event) =>
                                    patchQuery({ entityType: event.target.value })
                                }
                            >
                                <option value="">All entity types</option>
                                {entityTypeOptions.map((entityType) => (
                                    <option key={entityType} value={entityType}>
                                        {entityTypeLabel(entityType)}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="block min-w-0" htmlFor="activity-actor-filter">
                            <span className="label">Actor</span>
                            <span className="relative block">
                                <Search
                                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                />
                                <input
                                    id="activity-actor-filter"
                                    type="search"
                                    className="input pl-9"
                                    value={actorDraft}
                                    maxLength={100}
                                    autoComplete="off"
                                    placeholder="Name or email…"
                                    onChange={(event) => setActorDraft(event.target.value)}
                                />
                            </span>
                        </label>

                        <label className="block min-w-0" htmlFor="activity-from-filter">
                            <span className="label">From</span>
                            <input
                                id="activity-from-filter"
                                type="date"
                                className={`input${dateError ? " input-invalid" : ""}`}
                                value={query.from}
                                max={query.to || undefined}
                                aria-invalid={dateError ? "true" : undefined}
                                aria-describedby={dateError ? "activity-date-error" : undefined}
                                onChange={(event) =>
                                    patchQuery({ from: event.target.value })
                                }
                            />
                        </label>

                        <label className="block min-w-0" htmlFor="activity-to-filter">
                            <span className="label">To</span>
                            <input
                                id="activity-to-filter"
                                type="date"
                                className={`input${dateError ? " input-invalid" : ""}`}
                                value={query.to}
                                min={query.from || undefined}
                                aria-invalid={dateError ? "true" : undefined}
                                aria-describedby={dateError ? "activity-date-error" : undefined}
                                onChange={(event) =>
                                    patchQuery({ to: event.target.value })
                                }
                            />
                        </label>

                        <label className="block min-w-0" htmlFor="activity-limit-filter">
                            <span className="label">Rows per page</span>
                            <select
                                id="activity-limit-filter"
                                className="input"
                                value={query.limit}
                                onChange={(event) =>
                                    patchQuery({ limit: Number(event.target.value) })
                                }
                            >
                                {ACTIVITY_LIMITS.map((count) => (
                                    <option key={count} value={count}>
                                        {count} / page
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>

                    {dateError && (
                        <p
                            id="activity-date-error"
                            role="alert"
                            className="mt-3 flex items-center gap-1.5 text-xs font-medium text-danger"
                        >
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {dateError}
                        </p>
                    )}
                </div>

                <div className="border-b border-line px-4 py-3 sm:px-5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
                        <p className="text-sm text-text" aria-live="polite">
                            {resultsContent}
                        </p>
                        <Button
                            variant="subtle"
                            size="sm"
                            icon={RotateCcw}
                            onClick={clearFilters}
                            disabled={!canClear}
                            className="!px-2.5 !py-1.5"
                        >
                            Clear filters
                        </Button>
                    </div>

                    {activeChips.length > 0 && (
                        <ul
                            className="mt-2.5 flex flex-wrap gap-1.5"
                            aria-label="Active filters"
                        >
                            {activeChips.map((chip) => (
                                <li key={chip.key} className="max-w-full">
                                    <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-bg-soft py-1 pl-2.5 pr-1 text-xs font-medium text-heading">
                                        <span className="truncate">{chip.label}</span>
                                        <button
                                            type="button"
                                            onClick={() => removeFilter(chip.key)}
                                            aria-label={`Remove filter ${chip.label}`}
                                            title={`Remove ${chip.label}`}
                                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-white hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet"
                                        >
                                            <X className="h-3 w-3" aria-hidden="true" />
                                        </button>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div id="activity-results">
                    {dateError ? (
                        <EmptyState
                            icon={AlertCircle}
                            title="Invalid date range"
                            description={dateError}
                            action={
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={RotateCcw}
                                    onClick={() => patchQuery({ from: "", to: "" })}
                                >
                                    Reset dates
                                </Button>
                            }
                        />
                    ) : showSkeleton ? (
                        <TableSkeleton />
                    ) : activity.error ? (
                        <ErrorState
                            message={activity.error.message}
                            retryLabel="Retry"
                            onRetry={() => {
                                activity.run().catch(() => {});
                            }}
                        />
                    ) : logs.length === 0 ? (
                        <EmptyState
                            title={
                                hasFilters
                                    ? "No activity matches your filters"
                                    : "No activity recorded"
                            }
                            description={
                                hasFilters
                                    ? "Try adjusting or clearing the current filters to see more."
                                    : "Administrative actions and platform events will appear here once they are recorded."
                            }
                            action={
                                hasFilters ? (
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        icon={RotateCcw}
                                        onClick={clearFilters}
                                    >
                                        Clear filters
                                    </Button>
                                ) : null
                            }
                        />
                    ) : (
                        <>
                            {/* Mobile card view */}
                            <ul
                                className="divide-y divide-line md:hidden"
                                aria-label="Activity log entries"
                            >
                                {logs.map((log) => (
                                    <li
                                        key={log._id}
                                        className="space-y-2.5 p-4 transition-colors hover:bg-bg-soft/70"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <ActionBadge action={log.action} />
                                            {log.createdAt ? (
                                                <time
                                                    dateTime={log.createdAt}
                                                    className="pt-1 text-xs font-medium text-text"
                                                >
                                                    {formatDateTime(log.createdAt)}
                                                </time>
                                            ) : (
                                                <span className="text-xs text-muted">—</span>
                                            )}
                                        </div>
                                        <DescriptionText log={log} />
                                        <EntityLine
                                            log={log}
                                            copiedId={copiedId}
                                            onCopy={copyEntityId}
                                        />
                                        <div className="flex flex-wrap items-end justify-between gap-2 pt-0.5">
                                            <ActorBlock log={log} />
                                            <DetailsTrigger
                                                log={log}
                                                onOpen={() => setSelectedLog(log)}
                                            />
                                        </div>
                                    </li>
                                ))}
                            </ul>

                            {/* Tablet / desktop table */}
                            <div className="hidden md:block">
                                <ResponsiveTable
                                    headers={["Action", "Description", "Actor", "When", "Details"]}
                                    minWidth={1040}
                                    caption="Activity log entries"
                                    stickyHeader
                                >
                                    {logs.map((log) => (
                                        <tr
                                            key={log._id}
                                            className="align-top transition-colors hover:bg-bg-soft/70"
                                        >
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <ActionBadge action={log.action} />
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <DescriptionText log={log} />
                                                <EntityLine
                                                    log={log}
                                                    copiedId={copiedId}
                                                    onCopy={copyEntityId}
                                                />
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <ActorBlock log={log} />
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                {log.createdAt ? (
                                                    <time
                                                        dateTime={log.createdAt}
                                                        className="text-xs font-medium text-text"
                                                    >
                                                        {formatDateTime(log.createdAt)}
                                                    </time>
                                                ) : (
                                                    <span className="text-xs text-muted">—</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <DetailsTrigger
                                                    log={log}
                                                    onOpen={() => setSelectedLog(log)}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </ResponsiveTable>
                            </div>
                        </>
                    )}
                </div>

                {!dateError && !activity.error && !showSkeleton && (
                    <ActivityPagination
                        pagination={{ ...pagination, currentPage }}
                        onPage={goToPage}
                    />
                )}
            </div>

            <ActivityDetailsDrawer
                open={Boolean(selectedLog)}
                log={selectedLog}
                onClose={() => setSelectedLog(null)}
                copiedId={copiedId}
                onCopyEntityId={copyEntityId}
            />
        </>
    );
};

export default AdminActivityPanel;
