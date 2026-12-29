import { useEffect, useMemo, useState } from "react";
import {
    Archive,
    CheckCircle2,
    RotateCcw,
    Search
} from "lucide-react";

import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import useDebouncedValue from "../../../../hooks/useDebouncedValue";
import { useToast } from "../../../../context/ToastContext";
import { CHART_COLORS } from "../../../../theme/chartTheme";
import Loading from "../../../../components/Loading";
import Button from "../../../../components/Button";
import RatingStars from "../../../../components/RatingStars";
import {
    Avatar,
    EmptyState,
    ErrorState,
    Pagination,
    StatusBadge
} from "../../../../components/Ui";
import { exportViaEndpoint } from "../../../../utils/exportDownload";
import { formatDateTime } from "../../../../utils/format";
import { PanelIntro, ResponsiveTable } from "../shared";
import {
    ConfirmDialog,
    ExportMenu,
    FilterAction,
    FilterBar,
    FilterField,
    RowActionsMenu,
    SideDrawer
} from "./AdminUi";

const LIMITS = [10, 20, 50];
const STATUSES = ["New", "Reviewed", "Archived"];
const RATINGS = [5, 4, 3, 2, 1];
const SEARCH_DEBOUNCE_MS = 400;

const rowActionsFor = (item, onReview) => {
    if (item.status === "New") {
        return [
            {
                key: "reviewed",
                label: "Mark reviewed",
                icon: CheckCircle2,
                onSelect: () => onReview(item, "Reviewed")
            },
            {
                key: "archived",
                label: "Archive",
                icon: Archive,
                danger: true,
                onSelect: () => onReview(item, "Archived")
            }
        ];
    }
    if (item.status === "Reviewed") {
        return [
            {
                key: "archived",
                label: "Archive",
                icon: Archive,
                danger: true,
                onSelect: () => onReview(item, "Archived")
            }
        ];
    }
    if (item.status === "Archived") {
        return [
            {
                key: "restore",
                label: "Restore",
                icon: RotateCcw,
                onSelect: () => onReview(item, "New")
            }
        ];
    }
    return [];
};

const clampsTwoLines = {
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden"
};

export const AdminFeedbackPanel = () => {
    const toast = useToast();
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(20);
    const [status, setStatus] = useState("");
    const [rating, setRating] = useState("");
    const [expoId, setExpoId] = useState("");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);

    const [selectedIds, setSelectedIds] = useState([]);
    const [confirm, setConfirm] = useState(null);
    const [responseNote, setResponseNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [activeItem, setActiveItem] = useState(null);

    useEffect(() => {
        setPage(1);
    }, [status, rating, expoId, from, to, debouncedSearch, limit]);

    const exposData = useAsync(
        () => http.get("/admin/expos?limit=100&sort=title"),
        []
    );
    const expos = exposData.data?.expos || [];

    const filterParams = useMemo(() => {
        const filters = {};
        if (status) filters.status = status;
        if (rating) filters.rating = rating;
        if (expoId) filters.expoId = expoId;
        if (from) filters.from = from;
        if (to) filters.to = to;
        if (debouncedSearch.trim()) filters.search = debouncedSearch.trim();
        return filters;
    }, [status, rating, expoId, from, to, debouncedSearch]);

    const params = useMemo(() => {
        const p = new URLSearchParams({
            page: String(page),
            limit: String(limit),
            ...filterParams
        });
        return p.toString();
    }, [page, limit, filterParams]);

    const { data, loading, error, run } = useAsync(
        () => http.get(`/feedback?${params}`),
        [params]
    );
    const items = data?.feedback || [];
    const total = data?.total || 0;
    const pagination = data?.pagination || {
        currentPage: 1,
        limit,
        totalPages: 1
    };

    const summary = data?.summary || {};
    const statusCounts = summary.statusCounts || data?.counts || {};
    const averageRating = Number(summary.averageRating || 0);
    const totalReviews = Number(summary.totalReviews ?? 0);
    const newCount = Number(summary.new ?? summary.newCount ?? statusCounts.New ?? 0);
    const reviewedCount = Number(
        summary.reviewed ?? summary.reviewedCount ?? statusCounts.Reviewed ?? 0
    );
    const archivedCount = Number(
        summary.archived ?? summary.archivedCount ?? statusCounts.Archived ?? 0
    );

    const distribution = useMemo(() => {
        const raw = Array.isArray(summary.distribution)
            ? summary.distribution
            : Array.isArray(data?.distribution)
              ? data.distribution
              : [];
        const counts = new Map(
            raw.map((row) => [Number(row.rating), Number(row.count) || 0])
        );
        return RATINGS.slice()
            .reverse()
            .map((value) => ({ rating: value, count: counts.get(value) || 0 }));
    }, [summary.distribution, data?.distribution]);

    const maxDistribution = Math.max(
        1,
        ...distribution.map((row) => row.count)
    );

    useEffect(() => {
        setSelectedIds([]);
    }, [params]);

    const hasFilters = Boolean(
        status || rating || expoId || from || to || search.trim()
    );
    const clearFilters = () => {
        setStatus("");
        setRating("");
        setExpoId("");
        setFrom("");
        setTo("");
        setSearch("");
        setPage(1);
    };

    const start = total === 0 ? 0 : (pagination.currentPage - 1) * pagination.limit + 1;
    const end = Math.min(pagination.currentPage * pagination.limit, total);

    const allOnPageSelected =
        items.length > 0 && items.every((item) => selectedIds.includes(String(item._id)));
    const toggleAll = () => {
        if (allOnPageSelected) {
            setSelectedIds((ids) =>
                ids.filter((id) => !items.some((item) => String(item._id) === id))
            );
        } else {
            setSelectedIds((ids) => [
                ...new Set([...ids, ...items.map((item) => String(item._id))])
            ]);
        }
    };
    const toggleOne = (id) =>
        setSelectedIds((ids) =>
            ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]
        );

    const openBulk = (nextStatus) => {
        if (selectedIds.length === 0) return;
        setResponseNote("");
        setConfirm({ status: nextStatus, ids: [...selectedIds] });
    };

    const runBulk = async () => {
        if (!confirm) return;
        setBusy(true);
        try {
            const res = await http.patch("/feedback/bulk/review", {
                feedbackIds: confirm.ids,
                status: confirm.status,
                response: responseNote.trim() || undefined
            });
            const updated = res.updated?.length || 0;
            const skipped = res.skipped?.length || 0;
            const failed = res.errors?.length || 0;
            toast.success(
                `${updated} updated, ${skipped} skipped${failed ? `, ${failed} failed` : ""}.`
            );
            setActiveItem((current) =>
                current && confirm.ids.includes(String(current._id))
                    ? { ...current, status: confirm.status }
                    : current
            );
            setConfirm(null);
            setResponseNote("");
            setSelectedIds([]);
            run().catch(() => {});
        } catch (err) {
            toast.error(err.message || "Could not update the selected feedback.");
        } finally {
            setBusy(false);
        }
    };

    const reviewOne = async (item, nextStatus) => {
        try {
            await http.patch(`/feedback/${item._id}/review`, { status: nextStatus });
            toast.success(
                nextStatus === "Reviewed"
                    ? "Feedback marked as reviewed."
                    : nextStatus === "Archived"
                      ? "Feedback archived."
                      : "Feedback restored."
            );
            setActiveItem((current) =>
                current && String(current._id) === String(item._id)
                    ? { ...current, status: nextStatus }
                    : current
            );
            run().catch(() => {});
        } catch (err) {
            toast.error(err.message || "Could not update feedback.");
        }
    };

    const handleExport = async (format) => {
        if (exporting) return;
        setExporting(true);
        try {
            await exportViaEndpoint({
                url: "/feedback/export",
                params: filterParams,
                format,
                fallbackName: "feedback-export"
            });
            toast.success(
                format === "csv"
                    ? "Feedback exported as CSV."
                    : "Feedback exported as Excel (.xlsx)."
            );
        } catch (err) {
            toast.error(err.message || "Could not export feedback.");
        } finally {
            setExporting(false);
        }
    };

    const summaryCards = [
        {
            key: "average",
            label: "Average rating",
            value: totalReviews > 0 ? averageRating.toFixed(2) : "—",
            hint: <RatingStars rating={averageRating} className="mt-1" />
        },
        {
            key: "total",
            label: "Total reviews",
            value: totalReviews.toLocaleString(),
            hint: "All feedback submitted"
        },
        {
            key: "new",
            label: "New",
            value: newCount.toLocaleString(),
            hint: "Awaiting review"
        },
        {
            key: "reviewed",
            label: "Reviewed",
            value: reviewedCount.toLocaleString(),
            hint: "Reviewed by an admin"
        },
        {
            key: "archived",
            label: "Archived",
            value: archivedCount.toLocaleString(),
            hint: "Archived feedback"
        }
    ];

    const headers = [
        <input
            key="select-all"
            type="checkbox"
            aria-label="Select all feedback on this page"
            checked={allOnPageSelected}
            onChange={toggleAll}
        />,
        "User",
        "Context",
        "Rating",
        "Comment",
        "Status",
        "Actions"
    ];

    const activeName = activeItem
        ? activeItem.displayName ||
          activeItem.user?.fullName ||
          activeItem.name ||
          "Anonymous"
        : "";
    const activeEmail = activeItem
        ? activeItem.displayEmail ||
          activeItem.user?.email ||
          activeItem.email ||
          ""
        : "";
    const activeRole = activeItem
        ? activeItem.user?.role || activeItem.role || "Guest"
        : "";

    return (
        <>
            <PanelIntro
                title="Feedback"
                description="Review attendee feedback and the live rating summary."
                action={
                    <ExportMenu
                        onExport={handleExport}
                        exporting={exporting}
                        label="Export"
                    />
                }
            />

            <div className="mb-4 grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {summaryCards.map((card) => (
                        <div key={card.key} className="card p-3">
                            <p className="text-xs font-medium text-muted">{card.label}</p>
                            <p className="mt-1 text-xl font-bold text-heading">
                                {card.value}
                            </p>
                            <div className="mt-1 text-[11px] text-muted">
                                {card.hint}
                            </div>
                        </div>
                    ))}
                </div>

                <section
                    className="card p-4"
                    aria-label="Rating distribution from 1 to 5 stars"
                >
                    <div className="mb-2 flex items-center justify-between gap-2">
                        <h2 className="text-[13px] font-bold text-heading">
                            Rating distribution
                        </h2>
                        <span className="text-[11px] text-muted">1–5 stars</span>
                    </div>
                    <div className="space-y-1.5">
                        {distribution.map((row) => {
                            const percent =
                                maxDistribution > 0
                                    ? Math.round((row.count / maxDistribution) * 100)
                                    : 0;
                            const share =
                                totalReviews > 0
                                    ? Math.round((row.count / totalReviews) * 100)
                                    : 0;
                            const color = CHART_COLORS[(row.rating - 1) % CHART_COLORS.length];
                            return (
                                <div
                                    key={row.rating}
                                    className="flex items-center gap-2"
                                    role="img"
                                    aria-label={`${row.rating} star${
                                        row.rating === 1 ? "" : "s"
                                    }: ${row.count} review(s), ${share}%`}
                                >
                                    <span className="w-7 shrink-0 text-[11px] font-medium text-slate-600">
                                        {row.rating}★
                                    </span>
                                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                        <span
                                            className="block h-full rounded-full transition-all"
                                            style={{
                                                width: `${row.count > 0 ? Math.max(percent, 4) : 0}%`,
                                                backgroundColor: color
                                            }}
                                        />
                                    </span>
                                    <span className="w-7 shrink-0 text-right text-[11px] tabular-nums text-slate-600">
                                        {row.count}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                    <p className="mt-2 text-[11px] text-muted">
                        Based on {totalReviews.toLocaleString()} review(s)
                        {totalReviews > 0
                            ? ` · average ${averageRating.toFixed(2)} / 5`
                            : ""}
                    </p>
                </section>
            </div>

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
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search in comments..."
                                aria-label="Search feedback comments"
                            />
                        </div>
                    </FilterField>
                    <FilterField label="Status">
                        <select
                            className="input"
                            value={status}
                            onChange={(event) => setStatus(event.target.value)}
                            aria-label="Filter by status"
                        >
                            <option value="">All statuses</option>
                            {STATUSES.map((value) => (
                                <option key={value} value={value}>
                                    {value}
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterField label="Rating">
                        <select
                            className="input"
                            value={rating}
                            onChange={(event) => setRating(event.target.value)}
                            aria-label="Filter by rating"
                        >
                            <option value="">All ratings</option>
                            {RATINGS.map((value) => (
                                <option key={value} value={value}>
                                    {value} stars
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterField label="Expo" className="xl:col-span-2">
                        <select
                            className="input"
                            value={expoId}
                            onChange={(event) => setExpoId(event.target.value)}
                            aria-label="Filter by expo"
                        >
                            <option value="">All expos</option>
                            {expos.map((expo) => (
                                <option key={expo._id} value={expo._id}>
                                    {expo.title}
                                </option>
                            ))}
                        </select>
                    </FilterField>
                    <FilterField label="From">
                        <input
                            className="input"
                            type="date"
                            value={from ? String(from).slice(0, 10) : ""}
                            onChange={(event) => setFrom(event.target.value)}
                            aria-label="From date"
                        />
                    </FilterField>
                    <FilterField label="To">
                        <input
                            className="input"
                            type="date"
                            value={to ? String(to).slice(0, 10) : ""}
                            onChange={(event) => setTo(event.target.value)}
                            aria-label="To date"
                        />
                    </FilterField>
                    <FilterField label="Rows per page">
                        <select
                            className="input"
                            value={limit}
                            onChange={(event) => setLimit(Number(event.target.value))}
                            aria-label="Rows per page"
                        >
                            {LIMITS.map((value) => (
                                <option key={value} value={value}>
                                    {value} / page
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
                        Showing{" "}
                        <span className="font-semibold text-heading">
                            {start}–{end}
                        </span>{" "}
                        of <span className="font-semibold text-heading">{total}</span>
                    </span>
                    <span>Click a row to read the full comment and details.</span>
                </div>

                {selectedIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
                        <p className="text-sm font-medium text-slate-700">
                            {selectedIds.length} selected
                        </p>
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openBulk("Reviewed")}
                        >
                            Mark reviewed
                        </Button>
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openBulk("New")}
                        >
                            Reopen
                        </Button>
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openBulk("Archived")}
                        >
                            Archive
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="!text-muted hover:!bg-ice hover:!text-royal"
                            onClick={() => setSelectedIds([])}
                        >
                            Clear selection
                        </Button>
                    </div>
                )}

                {loading ? (
                    <Loading label="Loading feedback..." />
                ) : error ? (
                    <div className="p-4">
                        <ErrorState message={error.message} onRetry={run} />
                    </div>
                ) : items.length === 0 ? (
                    <EmptyState
                        title={
                            hasFilters
                                ? "No feedback matches your filters"
                                : "No feedback submitted yet"
                        }
                        description={
                            hasFilters
                                ? "Try different filters or clear them."
                                : "Attendee feedback will appear here."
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
                    <ResponsiveTable headers={headers} minWidth={1080} caption="Feedback">
                        {items.map((item) => {
                            const id = String(item._id);
                            const checked = selectedIds.includes(id);
                            const name =
                                item.displayName ||
                                item.user?.fullName ||
                                item.name ||
                                "Anonymous";
                            const email =
                                item.displayEmail ||
                                item.user?.email ||
                                item.email ||
                                "";
                            const role = item.user?.role || item.role || "Guest";
                            const comment = item.comment || "";
                            return (
                                <tr
                                    key={item._id}
                                    className="cursor-pointer align-top hover:bg-app/60 focus-visible:bg-app/60 focus-visible:outline-none"
                                    tabIndex={0}
                                    onClick={() => setActiveItem(item)}
                                    onKeyDown={(event) => {
                                        if (event.target !== event.currentTarget) return;
                                        if (event.key === "Enter" || event.key === " ") {
                                            event.preventDefault();
                                            setActiveItem(item);
                                        }
                                    }}
                                    aria-label={`Open feedback details from ${name}`}
                                >
                                    <td
                                        className="px-4 py-2.5"
                                        onClick={(event) => event.stopPropagation()}
                                        onKeyDown={(event) => event.stopPropagation()}
                                    >
                                        <input
                                            type="checkbox"
                                            aria-label={`Select feedback from ${name}`}
                                            checked={checked}
                                            onChange={() => toggleOne(id)}
                                            onClick={(event) => event.stopPropagation()}
                                        />
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <div className="flex items-center gap-2">
                                            <Avatar name={name} size="sm" />
                                            <div className="min-w-0">
                                                <p className="truncate text-[13px] font-medium text-slate-800">
                                                    {name}
                                                </p>
                                                {email && (
                                                    <p className="truncate text-[11px] text-muted">
                                                        {email}
                                                    </p>
                                                )}
                                                <p className="text-[11px] text-slate-500">
                                                    {role}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <p
                                            className="max-w-[190px] truncate text-xs text-slate-700"
                                            title={item.expo?.title || "General feedback"}
                                        >
                                            {item.expo?.title || "General feedback"}
                                        </p>
                                        <p className="mt-0.5 whitespace-nowrap text-[11px] text-muted">
                                            {item.createdAt
                                                ? formatDateTime(item.createdAt)
                                                : "—"}
                                        </p>
                                    </td>
                                    <td className="px-4 py-2.5">
                                        <RatingStars rating={item.rating || 0} />
                                        <p className="mt-0.5 text-[11px] text-muted">
                                            {item.rating || 0} / 5
                                        </p>
                                    </td>
                                    <td className="max-w-[340px] px-4 py-2.5">
                                        <p
                                            className="text-xs leading-5 text-slate-600"
                                            style={clampsTwoLines}
                                            title={comment || "No comment"}
                                        >
                                            {comment || "—"}
                                        </p>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2.5">
                                        <StatusBadge value={item.status} />
                                    </td>
                                    <td
                                        className="whitespace-nowrap px-4 py-2.5"
                                        onClick={(event) => event.stopPropagation()}
                                        onKeyDown={(event) => event.stopPropagation()}
                                    >
                                        <RowActionsMenu
                                            label={`Actions for feedback from ${name}`}
                                            actions={rowActionsFor(item, reviewOne)}
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </ResponsiveTable>
                )}
                <Pagination pagination={pagination} onPage={setPage} />
            </div>

            <SideDrawer
                open={Boolean(activeItem)}
                onClose={() => setActiveItem(null)}
                title="Feedback details"
                description={
                    activeItem
                        ? `${activeItem.expo?.title || "General feedback"} · ${
                              activeItem.status
                          }`
                        : undefined
                }
                footer={
                    <Button variant="secondary" size="sm" onClick={() => setActiveItem(null)}>
                        Close
                    </Button>
                }
            >
                {activeItem && (
                    <div className="space-y-4">
                        <div className="flex items-start gap-3">
                            <Avatar name={activeName} size="md" />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold text-heading">
                                    {activeName}
                                </p>
                                {activeEmail && (
                                    <p className="truncate text-xs text-muted">
                                        {activeEmail}
                                    </p>
                                )}
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                    <span className="badge bg-slate-100 text-slate-600">
                                        {activeRole}
                                    </span>
                                    <StatusBadge value={activeItem.status} />
                                    {activeItem.isAnonymous && (
                                        <span className="text-[11px] text-muted">
                                            Submitted anonymously
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-[11px] text-muted">Expo</p>
                                <p className="mt-0.5 text-[13px] font-semibold text-heading">
                                    {activeItem.expo?.title || "General feedback"}
                                </p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-[11px] text-muted">Submitted</p>
                                <p className="mt-0.5 text-[13px] font-semibold text-heading">
                                    {activeItem.createdAt
                                        ? formatDateTime(activeItem.createdAt)
                                        : "—"}
                                </p>
                            </div>
                        </div>

                        <div className="rounded-xl bg-app p-3">
                            <p className="text-[11px] text-muted">Rating</p>
                            <div className="mt-1 flex items-center gap-2">
                                <RatingStars rating={activeItem.rating || 0} />
                                <span className="text-xs font-medium text-slate-600">
                                    {activeItem.rating || 0} out of 5
                                </span>
                            </div>
                        </div>

                        <div>
                            <p className="mb-1 text-xs font-semibold text-slate-700">
                                Comment
                            </p>
                            <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">
                                {activeItem.comment || "No comment provided."}
                            </p>
                        </div>

                        <div>
                            <p className="mb-1 text-xs font-semibold text-slate-700">
                                Response
                            </p>
                            {activeItem.response ? (
                                <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">
                                    {activeItem.response}
                                </p>
                            ) : (
                                <p className="rounded-xl bg-app p-3 text-xs text-muted">
                                    No response saved yet.
                                </p>
                            )}
                        </div>
                    </div>
                )}
            </SideDrawer>

            <ConfirmDialog
                open={Boolean(confirm)}
                onClose={() => {
                    if (!busy) setConfirm(null);
                }}
                title="Update selected feedback"
                confirmLabel={
                    confirm?.status === "Archived"
                        ? "Archive"
                        : confirm?.status === "Reviewed"
                          ? "Mark reviewed"
                          : "Reopen"
                }
                confirmVariant={confirm?.status === "Archived" ? "danger" : "primary"}
                onConfirm={runBulk}
                busy={busy}
            >
                {confirm && (
                    <div className="space-y-4">
                        <p className="text-sm text-muted">
                            Set <span className="font-medium text-heading">{confirm.ids.length}</span>{" "}
                            feedback item(s) to{" "}
                            <span className="font-medium text-heading">{confirm.status}</span>?
                        </p>
                        <label className="block">
                            <span className="mb-1 block text-sm font-medium text-slate-700">
                                Response note{" "}
                                <span className="font-normal text-muted">
                                    (optional, applied to selected items)
                                </span>
                            </span>
                            <textarea
                                className="input min-h-20"
                                maxLength={2000}
                                value={responseNote}
                                onChange={(event) => setResponseNote(event.target.value)}
                                placeholder="Optional response note"
                            />
                        </label>
                    </div>
                )}
            </ConfirmDialog>
        </>
    );
};

export default AdminFeedbackPanel;
