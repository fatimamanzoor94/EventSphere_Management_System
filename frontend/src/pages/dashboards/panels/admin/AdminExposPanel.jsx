import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    Ban,
    CheckCircle2,
    Eye,
    FilePenLine,
    RotateCcw,
    Search,
    Send
} from "lucide-react";

import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import useDebouncedValue from "../../../../hooks/useDebouncedValue";
import { useToast } from "../../../../context/ToastContext";
import Loading from "../../../../components/Loading";
import Button from "../../../../components/Button";
import {
    EmptyState,
    ErrorState,
    Modal,
    Pagination,
    StatusBadge
} from "../../../../components/Ui";
import { formatDate, formatDateTime } from "../../../../utils/format";
import { exportViaEndpoint } from "../../../../utils/exportDownload";
import { PanelIntro, ResponsiveTable } from "../shared";
import {
    ConfirmDialog,
    ExportMenu,
    FilterAction,
    FilterBar,
    FilterField,
    RowActionsMenu,
    WarningNote
} from "./AdminUi";

const TRANSITIONS = {
    Draft: ["Published", "Cancelled"],
    Published: ["Draft", "Cancelled", "Completed"],
    Cancelled: ["Draft"],
    Completed: []
};

const STATUS_OPTIONS = ["Draft", "Published", "Cancelled", "Completed"];
const SORTS = [
    { value: "newest", label: "Newest first" },
    { value: "oldest", label: "Oldest first" },
    { value: "title", label: "Title (A–Z)" },
    { value: "status", label: "Status" },
    { value: "city", label: "City (A–Z)" },
    { value: "startDate", label: "Start date" },
    { value: "endDate", label: "End date" }
];
const SORT_VALUES = SORTS.map((sort) => sort.value);
const LIMITS = [10, 20, 50];
const SEARCH_DEBOUNCE_MS = 400;
const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const ACTION_META = {
    Published: { label: "Publish", icon: Send, danger: false },
    Draft: { label: "Move to draft", icon: FilePenLine, danger: false },
    Cancelled: { label: "Cancel", icon: Ban, danger: true },
    Completed: { label: "Mark completed", icon: CheckCircle2, danger: false }
};

const actionLabel = (status) => ACTION_META[status]?.label || status;

const hasEnded = (expo) => {
    const endDate = expo?.endDate ? new Date(expo.endDate) : null;
    return Boolean(
        endDate && !Number.isNaN(endDate.getTime()) && Date.now() > endDate.getTime()
    );
};

const expoStats = (expo) => {
    const stats = expo?.stats || {};
    return {
        registrations: Number(
            expo?.registrationCount ?? stats.registrations ?? 0
        ),
        reservations: Number(
            expo?.reservationCount ?? stats.reservations ?? 0
        ),
        applications: Number(
            expo?.applicationCount ?? stats.applications ?? 0
        )
    };
};

const readQuery = (params) => {
    const rawFrom = params.get("from") || "";
    const rawTo = params.get("to") || "";
    const rawOrganizer = params.get("organizer") || "";

    return {
        search: params.get("search") || "",
        status: ["", ...STATUS_OPTIONS].includes(params.get("status") || "")
            ? params.get("status") || ""
            : "",
        organizer: OBJECT_ID_PATTERN.test(rawOrganizer) ? rawOrganizer : "",
        from: DATE_PATTERN.test(rawFrom) ? rawFrom : "",
        to: DATE_PATTERN.test(rawTo) ? rawTo : "",
        sort: SORT_VALUES.includes(params.get("sort")) ? params.get("sort") : "newest",
        limit: LIMITS.includes(Number(params.get("limit"))) ? Number(params.get("limit")) : 20,
        page: Math.max(parseInt(params.get("page") || "1", 10) || 1, 1)
    };
};

const toParams = (query) => {
    const p = new URLSearchParams();
    p.set("tab", "expos");
    if (query.search) p.set("search", query.search);
    if (query.status) p.set("status", query.status);
    if (query.organizer) p.set("organizer", query.organizer);
    if (query.from) p.set("from", query.from);
    if (query.to) p.set("to", query.to);
    if (query.sort && query.sort !== "newest") p.set("sort", query.sort);
    if (query.limit !== 20) p.set("limit", String(query.limit));
    if (query.page > 1) p.set("page", String(query.page));
    return p;
};

const buildApiParams = (query) => {
    const p = new URLSearchParams();
    p.set("page", String(query.page));
    p.set("limit", String(query.limit));
    p.set("sort", query.sort || "newest");
    if (query.search) p.set("search", query.search);
    if (query.status) p.set("status", query.status);
    if (query.organizer) p.set("organizer", query.organizer);
    if (query.from) p.set("from", query.from);
    if (query.to) p.set("to", query.to);
    return p;
};

export const AdminExposPanel = () => {
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const query = useMemo(() => readQuery(searchParams), [searchParams]);
    const [searchDraft, setSearchDraft] = useState(query.search);
    const debouncedSearch = useDebouncedValue(searchDraft, SEARCH_DEBOUNCE_MS);

    useEffect(() => {
        setSearchDraft(query.search);
    }, [query.search]);

    const patchQuery = (patch, resetPage = true) => {
        const next = { ...query, ...patch };
        if (resetPage) next.page = 1;
        setSearchParams(toParams(next));
    };

    useEffect(() => {
        if (debouncedSearch !== query.search) {
            patchQuery({ search: debouncedSearch.trim() }, true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedSearch]);

    const apiParams = useMemo(
        () => buildApiParams(query).toString(),
        [query]
    );
    const { data, loading, error, run } = useAsync(
        () => http.get(`/admin/expos?${apiParams}`),
        [apiParams]
    );
    const expos = data?.expos || [];
    const total = data?.total || 0;
    const pagination = data?.pagination || {
        currentPage: 1,
        limit: query.limit,
        totalPages: 1
    };

    const organizersQuery = useAsync(
        () => http.get("/admin/users?role=Organizer&limit=100&sort=name"),
        []
    );
    const organizers = organizersQuery.data?.users || [];
    const organizerOptions =
        query.organizer && !organizers.some((user) => String(user._id) === query.organizer)
            ? [
                  ...organizers,
                  { _id: query.organizer, fullName: "Selected organizer" }
              ]
            : organizers;

    const [details, setDetails] = useState(null);
    const [confirm, setConfirm] = useState(null);
    const [reason, setReason] = useState("");
    const [saving, setSaving] = useState(false);
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
        if (!confirm) setReason("");
    }, [confirm]);

    const openConfirm = (expo, nextStatus) => {
        setReason("");
        setConfirm({ expo, nextStatus });
    };

    const submitStatus = async () => {
        if (!confirm) return;
        if (confirm.nextStatus === "Cancelled" && !reason.trim()) {
            toast.error("Please provide a reason for cancelling this expo.");
            return;
        }
        setSaving(true);
        try {
            await http.patch(`/admin/expos/${confirm.expo._id}/status`, {
                status: confirm.nextStatus,
                reason: reason.trim() || undefined
            });
            toast.success(
                `Expo status changed to ${confirm.nextStatus.toLowerCase()}.`
            );
            setConfirm(null);
            setReason("");
            run().catch(() => {});
        } catch (err) {
            toast.error(err.message || "Could not update expo status.");
        } finally {
            setSaving(false);
        }
    };

    const clearFilters = () => {
        setSearchDraft("");
        setSearchParams(
            toParams({
                ...query,
                search: "",
                status: "",
                organizer: "",
                from: "",
                to: "",
                sort: "newest",
                page: 1
            })
        );
    };

    const handleExport = async (format) => {
        if (exporting) return;
        setExporting(true);
        try {
            const params = buildApiParams(query);
            params.delete("page");
            params.delete("limit");
            await exportViaEndpoint({
                url: "/admin/expos/export",
                params: Object.fromEntries(params.entries()),
                format,
                fallbackName: "expos-export"
            });
            toast.success(
                format === "csv"
                    ? "Expos exported as CSV."
                    : "Expos exported as Excel (.xlsx)."
            );
        } catch (err) {
            toast.error(err.message || "Could not export expos.");
        } finally {
            setExporting(false);
        }
    };

    const hasFilters = Boolean(
        query.search ||
            query.status ||
            query.organizer ||
            query.from ||
            query.to ||
            query.sort !== "newest"
    );

    const start = total === 0 ? 0 : (pagination.currentPage - 1) * pagination.limit + 1;
    const end = Math.min(pagination.currentPage * pagination.limit, total);

    const confirmMeta = confirm ? ACTION_META[confirm.nextStatus] : null;
    const confirmStats = confirm ? expoStats(confirm.expo) : null;
    const confirmHasAffected =
        confirmStats &&
        (confirmStats.registrations > 0 || confirmStats.reservations > 0);
    const confirmNeedsReason = confirm?.nextStatus === "Cancelled";
    const confirmEnded = confirm ? hasEnded(confirm.expo) : false;

    return (
        <>
            <PanelIntro
                title="Expos"
                description="Review, publish, cancel or complete exhibitions across the platform."
                action={
                    <ExportMenu
                        onExport={handleExport}
                        exporting={exporting}
                        label="Export"
                    />
                }
            />
            <div className="card overflow-hidden">
                <FilterBar>
                    <FilterField label="Search" className="xl:col-span-2">
                        <div className="relative">
                            <Search
                                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                                aria-hidden="true"
                            />
                            <input
                                className="input pl-9"
                                placeholder="Search title, city or venue..."
                                aria-label="Search expos"
                                value={searchDraft}
                                onChange={(event) => setSearchDraft(event.target.value)}
                            />
                        </div>
                    </FilterField>
                    <FilterField label="Status">
                        <select
                            className="input"
                            aria-label="Filter by status"
                            value={query.status}
                            onChange={(event) => patchQuery({ status: event.target.value })}
                        >
                            <option value="">All statuses</option>
                            {STATUS_OPTIONS.map((status) => (
                                <option key={status} value={status}>
                                    {status}
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterField label="Organizer">
                        <select
                            className="input"
                            aria-label="Filter by organizer"
                            value={query.organizer}
                            onChange={(event) =>
                                patchQuery({ organizer: event.target.value })
                            }
                        >
                            <option value="">All organizers</option>
                            {organizerOptions.map((organizer) => (
                                <option key={organizer._id} value={organizer._id}>
                                    {organizer.fullName || "Unnamed organizer"}
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterField label="From">
                        <input
                            className="input"
                            type="date"
                            value={query.from}
                            onChange={(event) => patchQuery({ from: event.target.value })}
                            aria-label="From date"
                        />
                    </FilterField>
                    <FilterField label="To">
                        <input
                            className="input"
                            type="date"
                            value={query.to}
                            onChange={(event) => patchQuery({ to: event.target.value })}
                            aria-label="To date"
                        />
                    </FilterField>
                    <FilterField label="Sort by">
                        <select
                            className="input"
                            aria-label="Sort expos"
                            value={query.sort}
                            onChange={(event) => patchQuery({ sort: event.target.value })}
                        >
                            {SORTS.map((sort) => (
                                <option key={sort.value} value={sort.value}>
                                    {sort.label}
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterField label="Rows per page">
                        <select
                            className="input"
                            value={query.limit}
                            onChange={(event) =>
                                patchQuery({ limit: Number(event.target.value) })
                            }
                            aria-label="Rows per page"
                        >
                            {LIMITS.map((n) => (
                                <option key={n} value={n}>
                                    {n} / page
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterAction>
                        <Button
                            variant="secondary"
                            type="button"
                            icon={RotateCcw}
                            onClick={clearFilters}
                            disabled={!hasFilters}
                            fullWidth
                        >
                            Clear filters
                        </Button>
                    </FilterAction>
                </FilterBar>

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-xs text-muted">
                    <span>
                        Showing <span className="font-semibold text-heading">{start}–{end}</span> of{" "}
                        <span className="font-semibold text-heading">{total}</span> expo(s)
                    </span>
                    <span>Status changes are recorded and the organizer is notified.</span>
                </div>

                {loading ? (
                    <Loading label="Loading expos..." />
                ) : error ? (
                    <div className="p-4">
                        <ErrorState message={error.message} onRetry={run} />
                    </div>
                ) : expos.length === 0 ? (
                    <EmptyState
                        title={
                            hasFilters
                                ? "No expos match your filters"
                                : "No expos on the platform yet"
                        }
                        description={
                            hasFilters
                                ? "Try different filters or clear them."
                                : "Expos created by organizers will appear here."
                        }
                        action={
                            hasFilters ? (
                                <Button variant="secondary" onClick={clearFilters}>
                                    Clear filters
                                </Button>
                            ) : null
                        }
                    />
                ) : (
                    <ResponsiveTable
                        headers={["Expo", "Organizer", "Status", "Date range", "Actions"]}
                        minWidth={1040}
                        caption="Expos"
                    >
                        {expos.map((expo) => {
                            const transitions = TRANSITIONS[expo.status] || [];
                            const canComplete = hasEnded(expo);
                            const actions = transitions.map((nextStatus) => {
                                const meta = ACTION_META[nextStatus];
                                const disabled =
                                    nextStatus === "Completed" && !canComplete;
                                return {
                                    key: nextStatus,
                                    label: meta?.label || nextStatus,
                                    icon: meta?.icon,
                                    danger: Boolean(meta?.danger),
                                    disabled,
                                    title: disabled
                                        ? `Available after the expo ends${
                                              expo.endDate
                                                  ? ` on ${formatDate(expo.endDate)}`
                                                  : ""
                                          }`
                                        : undefined,
                                    hint:
                                        disabled && nextStatus === "Completed" && expo.endDate
                                            ? `Available after ${formatDate(expo.endDate)}`
                                            : undefined,
                                    onSelect: () => openConfirm(expo, nextStatus)
                                };
                            });
                            const organizerName = expo.organizer?.fullName || "—";
                            return (
                                <tr key={expo._id} className="hover:bg-app/60">
                                    <td className="px-4 py-2.5">
                                        <p
                                            className="max-w-[260px] line-clamp-2 text-[13px] font-semibold text-slate-800"
                                            title={expo.title}
                                        >
                                            {expo.title || "Untitled expo"}
                                        </p>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            {expo.city || "—"}
                                        </p>
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <p
                                            className="max-w-[190px] truncate text-[13px] text-slate-700"
                                            title={organizerName}
                                        >
                                            {organizerName}
                                        </p>
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <StatusBadge value={expo.status} />
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-500">
                                        {formatDate(expo.startDate)} –{" "}
                                        {formatDate(expo.endDate)}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5">
                                        <div className="flex flex-nowrap items-center gap-1.5 whitespace-nowrap">
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                type="button"
                                                icon={Eye}
                                                onClick={() => setDetails(expo)}
                                            >
                                                View details
                                            </Button>
                                            {actions.length > 0 && (
                                                <RowActionsMenu
                                                    label={`Status actions for ${expo.title}`}
                                                    actions={actions}
                                                />
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </ResponsiveTable>
                )}
                <Pagination
                    pagination={pagination}
                    onPage={(page) => patchQuery({ page }, false)}
                />
            </div>

            <Modal
                open={Boolean(details)}
                onClose={() => setDetails(null)}
                title="Expo details"
                size="lg"
                footer={
                    details ? (
                        <Button
                            variant="primary"
                            size="sm"
                            as={Link}
                            to={`/expos/${details._id}`}
                        >
                            Open public page
                        </Button>
                    ) : null
                }
            >
                {details && (() => {
                    const stats = expoStats(details);
                    return (
                        <div className="space-y-4">
                            <div>
                                <p className="text-lg font-bold text-heading">
                                    {details.title || "Untitled expo"}
                                </p>
                                <p className="mt-1 whitespace-pre-wrap text-sm text-muted">
                                    {details.description || "No description provided."}
                                </p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    <StatusBadge value={details.status} />
                                    {details.category && (
                                        <span className="badge bg-slate-100 text-slate-600">
                                            {details.category}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="rounded-xl bg-app p-3">
                                    <p className="text-xs text-muted">Organizer</p>
                                    <p className="text-sm font-semibold text-heading">
                                        {details.organizer?.fullName || "—"}
                                    </p>
                                    <p className="truncate text-xs text-slate-500">
                                        {details.organizer?.email || "—"}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-app p-3">
                                    <p className="text-xs text-muted">Location</p>
                                    <p className="text-sm font-semibold text-heading">
                                        {details.venue || "—"}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {details.city || "—"}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-app p-3">
                                    <p className="text-xs text-muted">Start / End</p>
                                    <p className="text-sm font-semibold text-heading">
                                        {formatDate(details.startDate)} –{" "}
                                        {formatDate(details.endDate)}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-app p-3">
                                    <p className="text-xs text-muted">
                                        Registration deadline
                                    </p>
                                    <p className="text-sm font-semibold text-heading">
                                        {details.registrationDeadline
                                            ? formatDateTime(details.registrationDeadline)
                                            : "—"}
                                    </p>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <div className="rounded-xl bg-app p-3 text-center">
                                    <p className="text-lg font-bold text-heading">
                                        {stats.registrations}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        Registrations
                                    </p>
                                </div>
                                <div className="rounded-xl bg-app p-3 text-center">
                                    <p className="text-lg font-bold text-heading">
                                        {stats.reservations}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        Reservations
                                    </p>
                                </div>
                                <div className="rounded-xl bg-app p-3 text-center">
                                    <p className="text-lg font-bold text-heading">
                                        {stats.applications}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        Applications
                                    </p>
                                </div>
                            </div>
                        </div>
                    );
                })()}
            </Modal>

            <ConfirmDialog
                open={Boolean(confirm)}
                onClose={() => {
                    if (!saving) setConfirm(null);
                }}
                title={
                    confirm?.nextStatus === "Cancelled"
                        ? "Cancel this expo?"
                        : confirm?.nextStatus === "Completed"
                          ? "Mark expo as completed?"
                          : confirm?.nextStatus === "Draft"
                            ? "Move expo to draft?"
                            : "Publish this expo?"
                }
                description={
                    confirm
                        ? `${confirm.expo.title} · ${confirm.expo.status} → ${confirm.nextStatus}`
                        : undefined
                }
                confirmLabel={confirmMeta?.label || "Confirm"}
                confirmVariant={confirmMeta?.danger ? "danger" : "primary"}
                cancelLabel={confirmNeedsReason ? "Keep expo" : "Cancel"}
                onConfirm={submitStatus}
                busy={saving}
                disabled={
                    !confirm ||
                    (confirmNeedsReason && !reason.trim()) ||
                    (confirm?.nextStatus === "Completed" && !confirmEnded)
                }
                icon={confirmMeta?.icon}
            >
                {confirm && (
                    <div className="space-y-4">
                        <p className="text-sm text-muted">
                            Change{" "}
                            <span className="font-medium text-heading">
                                {confirm.expo.title}
                            </span>{" "}
                            from{" "}
                            <span className="font-medium text-heading">
                                {confirm.expo.status}
                            </span>{" "}
                            to{" "}
                            <span className="font-medium text-heading">
                                {confirm.nextStatus}
                            </span>
                            ?
                        </p>

                        {confirmHasAffected && (
                            <WarningNote>
                                This expo has{" "}
                                <strong>{confirmStats.registrations}</strong> registration(s)
                                and <strong>{confirmStats.reservations}</strong> booth
                                reservation(s).{" "}
                                {confirm.nextStatus === "Cancelled"
                                    ? "Affected attendees and exhibitors will be notified that the expo was cancelled."
                                    : confirm.nextStatus === "Draft"
                                      ? "Moving it to draft does not cancel these registrations or reservations."
                                      : confirm.nextStatus === "Completed"
                                        ? "Existing registrations and reservations remain attached to this expo."
                                        : "The organizer will be notified of this status change."}
                            </WarningNote>
                        )}

                        {confirm.nextStatus === "Completed" && !confirmEnded && (
                            <WarningNote>
                                This expo can only be marked as completed after its end date
                                {confirm.expo.endDate
                                    ? ` (${formatDate(confirm.expo.endDate)})`
                                    : ""}
                                .
                            </WarningNote>
                        )}

                        <label className="block">
                            <span className="mb-1 block text-sm font-medium text-slate-700">
                                {confirmNeedsReason ? (
                                    <>
                                        Cancellation reason{" "}
                                        <span className="text-danger">*</span>
                                    </>
                                ) : (
                                    <>
                                        Reason{" "}
                                        <span className="font-normal text-muted">
                                            (optional, saved to activity log)
                                        </span>
                                    </>
                                )}
                            </span>
                            <textarea
                                className="input min-h-20"
                                maxLength={300}
                                required={confirmNeedsReason}
                                aria-required={confirmNeedsReason || undefined}
                                value={reason}
                                onChange={(event) => setReason(event.target.value)}
                                placeholder={
                                    confirmNeedsReason
                                        ? "Tell affected users why this expo is being cancelled"
                                        : "Reason for this status change"
                                }
                            />
                        </label>

                        {confirmNeedsReason && !reason.trim() && (
                            <p className="text-xs text-danger">
                                A reason is required to cancel an expo.
                            </p>
                        )}

                        <p className="text-xs text-muted">
                            {confirmNeedsReason
                                ? "The organizer and affected attendees/exhibitors will be notified."
                                : confirm.nextStatus === "Completed"
                                  ? "The expo will be marked completed for all users."
                                  : "The organizer will be notified and the change will be recorded in the activity log."}
                        </p>
                    </div>
                )}
            </ConfirmDialog>
        </>
    );
};

export default AdminExposPanel;
