import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    CheckCircle2,
    Eye,
    RotateCcw,
    Search,
    Store,
    XCircle
} from "lucide-react";

import { http } from "../../../../api/client";
import { useExpoLiveUpdates } from "../../../../hooks/useExpoLiveUpdates";
import { useToast } from "../../../../context/ToastContext";
import Loading from "../../../../components/Loading";
import Button from "../../../../components/Button";
import { EmptyState, ErrorState, StatusBadge } from "../../../../components/Ui";
import { formatCurrency, formatDateTime } from "../../../../utils/format";
import { PanelIntro, ResponsiveTable, friendlyError } from "../shared";
import {
    ConfirmDialog,
    FilterAction,
    FilterBar,
    FilterField,
    RowActionsMenu,
    SideDrawer,
    WarningNote
} from "../admin/AdminUi";
import { resolveExpoId, writeStoredExpoId, expoCountLabel } from "./expoSelection";

const STATUSES = ["Pending", "Approved", "Rejected", "Cancelled"];

const text = (value) => String(value ?? "").trim();

const recExpoId = (r) => (r?.expo?._id ? String(r.expo._id) : (r?.expo ? String(r.expo) : null));

export const OrganizerReservationsPanel = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const [expos, setExpos] = useState([]);
    const [exposLoaded, setExposLoaded] = useState(false);
    const [reservations, setReservations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [details, setDetails] = useState(null);
    const [confirm, setConfirm] = useState(null);
    const [reason, setReason] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        http.get("/expos/my-expos").then((d) => {
            setExpos(d?.expos || []);
        }).catch(() => {}).finally(() => setExposLoaded(true));
    }, []);

    const urlId = params.get("expo") || "";
    const effectiveId = exposLoaded ? resolveExpoId(urlId, expos) : "";
    const expoId = effectiveId;

    useEffect(() => {
        if (!exposLoaded) return;
        if (effectiveId !== urlId) {
            setParams((prev) => {
                const next = new URLSearchParams(prev);
                if (effectiveId) next.set("expo", effectiveId);
                else next.delete("expo");
                return next;
            }, { replace: true });
        }
        if (effectiveId) writeStoredExpoId(effectiveId);
    }, [exposLoaded, effectiveId, urlId, setParams]);

    const load = useCallback(async () => {
        setLoading(true); setError(null);
        try {
            const data = await http.get("/reservations");
            setReservations(data?.reservations || data?.data?.reservations || []);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);
    useExpoLiveUpdates(expoId, load);

    const selectExpo = (id) => {
        setParams((prev) => {
            const next = new URLSearchParams(prev);
            if (id) next.set("expo", id); else next.delete("expo");
            return next;
        });
        writeStoredExpoId(id || "");
    };

    const visible = useMemo(() => {
        if (!expoId) return reservations;
        return reservations.filter((r) => recExpoId(r) === expoId);
    }, [reservations, expoId]);

    const expoCounts = useMemo(() => {
        const counts = {};
        for (const r of reservations) {
            const id = recExpoId(r);
            if (id) counts[id] = (counts[id] || 0) + 1;
        }
        return counts;
    }, [reservations]);

    const expoById = useMemo(() => {
        const map = new Map();
        for (const expo of expos) map.set(String(expo._id), expo);
        return map;
    }, [expos]);

    const otherExpo = useMemo(() => {
        if (!expoId) return null;
        return expos.find((expo) => String(expo._id) !== expoId && (expoCounts[String(expo._id)] || 0) > 0) || null;
    }, [expos, expoId, expoCounts]);

    const expoTitleOf = (r) => {
        if (r?.expo?.title) return r.expo.title;
        const id = recExpoId(r);
        if (id && expoById.has(id)) return expoById.get(id).title;
        return "—";
    };

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase();
        return visible.filter((r) => {
            if (status && r.status !== status) return false;
            if (!term) return true;
            return [
                r.booth?.boothNumber,
                r.booth?.boothName,
                r.exhibitor?.fullName,
                r.exhibitor?.email,
                r.message,
                r.rejectionReason,
                r.status
            ].some((value) => text(value).toLowerCase().includes(term));
        });
    }, [visible, search, status]);

    const selectedExpoTitle = expoId
        ? (expoById.get(expoId)?.title || "selected expo")
        : "All expos";
    const filterSummary = [
        `Expo: ${selectedExpoTitle}`,
        search.trim() ? `Search: "${search.trim()}"` : null,
        status ? `Status: ${status}` : null
    ].filter(Boolean).join(" · ");

    const hasFilters = Boolean(search.trim() || status || expoId);
    const clearFilters = () => { setSearch(""); setStatus(""); selectExpo(""); };

    const openConfirm = (reservation, nextStatus) => {
        setReason("");
        setConfirm({ reservation, nextStatus });
    };

    const review = async () => {
        if (!confirm) return;
        const { reservation, nextStatus } = confirm;
        if (nextStatus === "Rejected" && !reason.trim()) {
            toast.error("Please provide a reason for rejecting this reservation.");
            return;
        }
        setSaving(true);
        try {
            await http.patch(`/reservations/${reservation._id}/review`, {
                status: nextStatus,
                rejectionReason: nextStatus === "Rejected" ? reason.trim() : ""
            });
            toast.success(`Reservation ${nextStatus.toLowerCase()}.`);
            setConfirm(null);
            setReason("");
            setDetails(null);
            load();
        } catch (err) {
            toast.error(friendlyError(err, "Could not review this reservation. Please try again."));
        } finally {
            setSaving(false);
        }
    };

    const pendingCount = visible.filter((r) => r.status === "Pending").length;

    return (
        <>
            <PanelIntro
                title="Reservations"
                description="Review booth reservation requests for your expos."
            />

            <div className="card overflow-hidden">
                <FilterBar className="xl:!grid-cols-5">
                    <FilterField label="Expo" className="xl:col-span-2">
                        <select className="input" aria-label="Filter by expo" value={expoId} onChange={(e) => selectExpo(e.target.value)}>
                            <option value="">All expos</option>
                            {expos.map((expo) => <option key={expo._id} value={expo._id}>{expoCountLabel(expo, expoCounts[String(expo._id)] || 0)}</option>)}
                        </select>
                    </FilterField>
                    <FilterField label="Search">
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                            <input
                                className="input pl-9"
                                placeholder="Booth or exhibitor..."
                                aria-label="Search reservations"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </FilterField>
                    <FilterField label="Status">
                        <select className="input" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
                            <option value="">All statuses</option>
                            {STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                    </FilterField>
                    <FilterAction>
                        <Button variant="secondary" type="button" icon={RotateCcw} onClick={clearFilters} disabled={!hasFilters} fullWidth>
                            Clear filters
                        </Button>
                    </FilterAction>
                </FilterBar>

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-xs text-muted">
                    <span>Showing <span className="font-semibold text-heading">{filtered.length}</span> of <span className="font-semibold text-heading">{reservations.length}</span> reservation(s)</span>
                    {pendingCount > 0 && <span><span className="font-semibold text-heading">{pendingCount}</span> awaiting review</span>}
                </div>

                {loading ? (
                    <Loading label="Loading reservations..." />
                ) : error ? (
                    <div className="p-4"><ErrorState message={friendlyError(error, "We could not load reservations for this expo.")} onRetry={load} /></div>
                ) : !expos.length ? (
                    <EmptyState
                        icon={Store}
                        title="No expos yet"
                        description="Create your first expo to get started."
                        action={<Button onClick={() => navigate("/dashboard?tab=expos")}>Create your first expo</Button>}
                    />
                ) : visible.length === 0 && otherExpo ? (
                    <EmptyState
                        icon={Store}
                        title={`No reservations for ${selectedExpoTitle}.`}
                        description={`Expo: ${selectedExpoTitle}. ${selectedExpoTitle} has no reservations, but ${otherExpo.title} does.`}
                        action={<Button onClick={() => selectExpo(otherExpo._id)}>Switch to {otherExpo.title}</Button>}
                    />
                ) : visible.length === 0 ? (
                    <EmptyState
                        icon={Store}
                        title={expoId ? `No reservations for ${selectedExpoTitle}` : "No reservations yet"}
                        description={`${filterSummary}. Booth reservation requests will appear here once submitted.`}
                    />
                ) : filtered.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="No reservations match your filters"
                        description={`${filterSummary}. Try a different search, status, or expo.`}
                        action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
                    />
                ) : (
                    <ResponsiveTable
                        headers={expoId
                            ? ["Booth", "Exhibitor", "Status", "Requested", "Actions"]
                            : ["Booth", "Exhibitor", "Expo", "Status", "Requested", "Actions"]}
                        minWidth={860}
                        caption="Booth reservations"
                    >
                        {filtered.map((r) => (
                            <tr key={r._id} className="hover:bg-app/60">
                                <td className="px-4 py-2.5">
                                    <p className="font-semibold text-heading">{r.booth?.boothNumber || "—"}</p>
                                    <p className="mt-0.5 text-xs text-muted">{r.booth?.boothName || ""}</p>
                                </td>
                                <td className="px-4 py-2.5">
                                    <p className="text-[13px] text-slate-700">{r.exhibitor?.fullName || r.exhibitor?.email || "—"}</p>
                                    <p className="mt-0.5 text-xs text-muted">{r.exhibitor?.email || ""}</p>
                                </td>
                                {!expoId && <td className="whitespace-nowrap px-4 py-2.5">{expoTitleOf(r)}</td>}
                                <td className="whitespace-nowrap px-4 py-2.5"><StatusBadge value={r.status} /></td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted">
                                    {r.createdAt ? formatDateTime(r.createdAt) : "—"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5">
                                    <div className="flex flex-nowrap items-center gap-1.5">
                                        <Button variant="secondary" size="sm" icon={Eye} onClick={() => setDetails(r)}>
                                            View details
                                        </Button>
                                        {r.status === "Pending" && (
                                            <RowActionsMenu
                                                label={`Review actions for booth ${r.booth?.boothNumber || "reservation"}`}
                                                actions={[
                                                    { key: "approve", label: "Approve", icon: CheckCircle2, onSelect: () => openConfirm(r, "Approved") },
                                                    { key: "reject", label: "Reject", icon: XCircle, danger: true, onSelect: () => openConfirm(r, "Rejected") }
                                                ]}
                                            />
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </ResponsiveTable>
                )}
            </div>

            <SideDrawer
                open={Boolean(details)}
                onClose={() => setDetails(null)}
                title="Reservation details"
                description={details ? `Booth ${details.booth?.boothNumber || "—"} · ${details.status || "Pending"}` : undefined}
                footer={
                    details ? (
                        <>
                            <Button variant="secondary" size="sm" onClick={() => setDetails(null)}>Close</Button>
                            {details.status === "Pending" && (
                                <>
                                    <Button variant="secondary" size="sm" icon={XCircle} onClick={() => openConfirm(details, "Rejected")}>Reject</Button>
                                    <Button variant="primary" size="sm" icon={CheckCircle2} onClick={() => openConfirm(details, "Approved")}>Approve</Button>
                                </>
                            )}
                        </>
                    ) : null
                }
            >
                {details && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                            <StatusBadge value={details.status} />
                            {details.booth?.boothNumber && (
                                <span className="badge bg-slate-100 text-slate-600">Booth {details.booth.boothNumber}</span>
                            )}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Exhibitor</p>
                                <p className="text-sm font-semibold text-heading">{details.exhibitor?.fullName || "—"}</p>
                                <p className="break-all text-xs text-slate-500">{details.exhibitor?.email || "—"}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Booth</p>
                                <p className="text-sm font-semibold text-heading">{details.booth?.boothName || details.booth?.boothNumber || "—"}</p>
                                <p className="text-xs text-slate-500">{formatCurrency(details.booth?.price)}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Requested</p>
                                <p className="text-sm font-semibold text-heading">{details.createdAt ? formatDateTime(details.createdAt) : "—"}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Reviewed</p>
                                <p className="text-sm font-semibold text-heading">{details.reviewedAt ? formatDateTime(details.reviewedAt) : "Awaiting review"}</p>
                            </div>
                        </div>
                        {details.message && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Request message</p>
                                <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">{details.message}</p>
                            </div>
                        )}
                        {details.rejectionReason && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Rejection reason</p>
                                <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">{details.rejectionReason}</p>
                            </div>
                        )}
                    </div>
                )}
            </SideDrawer>

            <ConfirmDialog
                open={Boolean(confirm)}
                onClose={() => { if (!saving) setConfirm(null); }}
                title={confirm?.nextStatus === "Approved" ? "Approve this reservation?" : "Reject this reservation?"}
                description={confirm ? `Booth ${confirm.reservation.booth?.boothNumber || "—"} · ${confirm.reservation.exhibitor?.fullName || "Exhibitor"}` : undefined}
                confirmLabel={confirm?.nextStatus === "Approved" ? "Approve" : "Reject"}
                confirmVariant={confirm?.nextStatus === "Approved" ? "primary" : "danger"}
                icon={confirm?.nextStatus === "Approved" ? CheckCircle2 : XCircle}
                onConfirm={review}
                busy={saving}
                disabled={confirm?.nextStatus === "Rejected" && !reason.trim()}
            >
                {confirm && (
                    <div className="space-y-4">
                        <p className="text-sm text-muted">
                            {confirm.nextStatus === "Approved"
                                ? `Approve booth ${confirm.reservation.booth?.boothNumber || ""} for ${confirm.reservation.exhibitor?.fullName || "this exhibitor"}?`
                                : `Reject the reservation for booth ${confirm.reservation.booth?.boothNumber || ""}?`}
                        </p>
                        {confirm.nextStatus === "Approved" ? (
                            <WarningNote>
                                Approving reserves this booth for the exhibitor and makes it unavailable to others.
                            </WarningNote>
                        ) : (
                            <label className="block">
                                <span className="mb-1 block text-sm font-medium text-slate-700">
                                    Rejection reason <span className="text-danger">*</span>
                                </span>
                                <textarea
                                    className="input min-h-24"
                                    maxLength={500}
                                    required
                                    value={reason}
                                    onChange={(event) => setReason(event.target.value)}
                                    placeholder="Explain why this reservation was rejected"
                                />
                            </label>
                        )}
                        {confirm.nextStatus === "Rejected" && !reason.trim() && (
                            <p className="text-xs text-danger">A reason is required to reject a reservation.</p>
                        )}
                    </div>
                )}
            </ConfirmDialog>
        </>
    );
};

export default OrganizerReservationsPanel;
