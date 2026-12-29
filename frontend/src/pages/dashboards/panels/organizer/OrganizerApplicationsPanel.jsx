import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    CheckCircle2,
    ClipboardList,
    Eye,
    RotateCcw,
    Search,
    XCircle
} from "lucide-react";

import { http } from "../../../../api/client";
import { useExpoLiveUpdates } from "../../../../hooks/useExpoLiveUpdates";
import { useToast } from "../../../../context/ToastContext";
import Loading from "../../../../components/Loading";
import Button from "../../../../components/Button";
import { EmptyState, ErrorState, StatusBadge } from "../../../../components/Ui";
import { formatDateTime } from "../../../../utils/format";
import { PanelIntro, ResponsiveTable, friendlyError } from "../shared";
import {
    ConfirmDialog,
    FilterAction,
    FilterBar,
    FilterField,
    RowActionsMenu,
    SideDrawer
} from "../admin/AdminUi";
import { resolveExpoId, writeStoredExpoId, expoCountLabel } from "./expoSelection";

const STATUSES = ["Pending", "Approved", "Rejected"];

const text = (value) => String(value ?? "").trim();

const recExpoId = (r) => (r?.expo?._id ? String(r.expo._id) : (r?.expo ? String(r.expo) : null));

export const OrganizerApplicationsPanel = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const [expos, setExpos] = useState([]);
    const [exposLoaded, setExposLoaded] = useState(false);
    const [applications, setApplications] = useState([]);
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
            const data = await http.get("/exhibitors/applications");
            setApplications(data?.applications || data?.data?.applications || []);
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
        if (!expoId) return applications;
        return applications.filter((r) => recExpoId(r) === expoId);
    }, [applications, expoId]);

    const expoCounts = useMemo(() => {
        const counts = {};
        for (const r of applications) {
            const id = recExpoId(r);
            if (id) counts[id] = (counts[id] || 0) + 1;
        }
        return counts;
    }, [applications]);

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
        return visible.filter((app) => {
            if (status && app.status !== status) return false;
            if (!term) return true;
            return [
                app.exhibitor?.fullName,
                app.exhibitor?.email,
                app.company?.companyName,
                app.company?.industry,
                app.organizerResponse,
                app.status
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

    const openConfirm = (application, nextStatus) => {
        setReason("");
        setConfirm({ application, nextStatus });
    };

    const review = async () => {
        if (!confirm) return;
        const { application, nextStatus } = confirm;
        if (nextStatus === "Rejected" && !reason.trim()) {
            toast.error("Please provide a reason for rejecting this application.");
            return;
        }
        setSaving(true);
        try {
            await http.patch(`/exhibitors/applications/${application._id}/review`, {
                status: nextStatus,
                organizerResponse: reason.trim() || undefined
            });
            toast.success(`Application ${nextStatus.toLowerCase()}.`);
            setConfirm(null);
            setReason("");
            setDetails(null);
            load();
        } catch (err) {
            toast.error(friendlyError(err, "Could not review this application. Please try again."));
        } finally {
            setSaving(false);
        }
    };

    const pendingCount = visible.filter((app) => app.status === "Pending").length;

    return (
        <>
            <PanelIntro
                title="Applications"
                description="Review exhibitor applications for your expos."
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
                                placeholder="Exhibitor or company..."
                                aria-label="Search applications"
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
                    <span>Showing <span className="font-semibold text-heading">{filtered.length}</span> of <span className="font-semibold text-heading">{applications.length}</span> application(s)</span>
                    {pendingCount > 0 && <span><span className="font-semibold text-heading">{pendingCount}</span> awaiting review</span>}
                </div>

                {loading ? (
                    <Loading label="Loading applications..." />
                ) : error ? (
                    <div className="p-4"><ErrorState message={friendlyError(error, "We could not load applications for this expo.")} onRetry={load} /></div>
                ) : !expos.length ? (
                    <EmptyState
                        icon={ClipboardList}
                        title="No expos yet"
                        description="Create your first expo to get started."
                        action={<Button onClick={() => navigate("/dashboard?tab=expos")}>Create your first expo</Button>}
                    />
                ) : visible.length === 0 && otherExpo ? (
                    <EmptyState
                        icon={ClipboardList}
                        title={`No applications for ${selectedExpoTitle}.`}
                        description={`Expo: ${selectedExpoTitle}. ${selectedExpoTitle} has no applications, but ${otherExpo.title} does.`}
                        action={<Button onClick={() => selectExpo(otherExpo._id)}>Switch to {otherExpo.title}</Button>}
                    />
                ) : visible.length === 0 ? (
                    <EmptyState
                        icon={ClipboardList}
                        title={expoId ? `No applications for ${selectedExpoTitle}` : "No applications yet"}
                        description={filterSummary + ". Exhibitor applications will appear here once submitted."}
                    />
                ) : filtered.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="No applications match your filters"
                        description={`${filterSummary}. Try a different search, status, or expo.`}
                        action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
                    />
                ) : (
                    <ResponsiveTable
                        headers={expoId
                            ? ["Exhibitor", "Company", "Status", "Applied", "Actions"]
                            : ["Exhibitor", "Company", "Expo", "Status", "Applied", "Actions"]}
                        minWidth={860}
                        caption="Exhibitor applications"
                    >
                        {filtered.map((app) => (
                            <tr key={app._id} className="hover:bg-app/60">
                                <td className="px-4 py-2.5">
                                    <p className="font-semibold text-heading">{app.exhibitor?.fullName || "—"}</p>
                                    <p className="mt-0.5 text-xs text-muted">{app.exhibitor?.email || ""}</p>
                                </td>
                                <td className="px-4 py-2.5">
                                    <p className="text-[13px] text-slate-700">{app.company?.companyName || "—"}</p>
                                    <p className="mt-0.5 text-xs text-muted">{app.company?.industry || ""}</p>
                                </td>
                                {!expoId && <td className="whitespace-nowrap px-4 py-2.5">{expoTitleOf(app)}</td>}
                                <td className="whitespace-nowrap px-4 py-2.5"><StatusBadge value={app.status} /></td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted">
                                    {app.createdAt ? formatDateTime(app.createdAt) : "—"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5">
                                    <div className="flex flex-nowrap items-center gap-1.5">
                                        <Button variant="secondary" size="sm" icon={Eye} onClick={() => setDetails(app)}>
                                            View details
                                        </Button>
                                        {app.status === "Pending" && (
                                            <RowActionsMenu
                                                label={`Review actions for ${app.exhibitor?.fullName || app.company?.companyName || "application"}`}
                                                actions={[
                                                    { key: "approve", label: "Approve", icon: CheckCircle2, onSelect: () => openConfirm(app, "Approved") },
                                                    { key: "reject", label: "Reject", icon: XCircle, danger: true, onSelect: () => openConfirm(app, "Rejected") }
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
                title="Application details"
                description={details ? `${details.company?.companyName || details.exhibitor?.fullName || "Exhibitor"} · ${details.status || "Pending"}` : undefined}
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
                            {details.company?.industry && (
                                <span className="badge bg-slate-100 text-slate-600">{details.company.industry}</span>
                            )}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Exhibitor</p>
                                <p className="text-sm font-semibold text-heading">{details.exhibitor?.fullName || "—"}</p>
                                <p className="break-all text-xs text-slate-500">{details.exhibitor?.email || "—"}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Company</p>
                                <p className="text-sm font-semibold text-heading">{details.company?.companyName || "—"}</p>
                                <p className="text-xs text-slate-500">{details.company?.contactNumber || "—"}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Applied</p>
                                <p className="text-sm font-semibold text-heading">{details.createdAt ? formatDateTime(details.createdAt) : "—"}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Reviewed</p>
                                <p className="text-sm font-semibold text-heading">{details.reviewedAt ? formatDateTime(details.reviewedAt) : "Awaiting review"}</p>
                            </div>
                        </div>
                        {details.company?.description && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Company description</p>
                                <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">{details.company.description}</p>
                            </div>
                        )}
                        {details.boothRequirements && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Booth requirements</p>
                                <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">{details.boothRequirements}</p>
                            </div>
                        )}
                        {details.message && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Message</p>
                                <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">{details.message}</p>
                            </div>
                        )}
                        {details.organizerResponse && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Your response</p>
                                <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">{details.organizerResponse}</p>
                            </div>
                        )}
                    </div>
                )}
            </SideDrawer>

            <ConfirmDialog
                open={Boolean(confirm)}
                onClose={() => { if (!saving) setConfirm(null); }}
                title={confirm?.nextStatus === "Approved" ? "Approve this application?" : "Reject this application?"}
                description={confirm ? `${confirm.application.exhibitor?.fullName || "Exhibitor"} · ${confirm.application.company?.companyName || "—"}` : undefined}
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
                                ? `Approve the application from ${confirm.application.company?.companyName || confirm.application.exhibitor?.fullName || "this exhibitor"}?`
                                : `Reject the application from ${confirm.application.company?.companyName || confirm.application.exhibitor?.fullName || "this exhibitor"}?`}
                        </p>
                        <label className="block">
                            <span className="mb-1 block text-sm font-medium text-slate-700">
                                {confirm.nextStatus === "Rejected" ? (
                                    <>Rejection reason <span className="text-danger">*</span></>
                                ) : (
                                    <>Response <span className="font-normal text-muted">(optional)</span></>
                                )}
                            </span>
                            <textarea
                                className="input min-h-24"
                                maxLength={1000}
                                required={confirm.nextStatus === "Rejected"}
                                value={reason}
                                onChange={(event) => setReason(event.target.value)}
                                placeholder={confirm.nextStatus === "Rejected" ? "Explain why this application was rejected" : "Optional note to the exhibitor"}
                            />
                        </label>
                        {confirm.nextStatus === "Rejected" && !reason.trim() && (
                            <p className="text-xs text-danger">A reason is required to reject an application.</p>
                        )}
                    </div>
                )}
            </ConfirmDialog>
        </>
    );
};

export default OrganizerApplicationsPanel;
