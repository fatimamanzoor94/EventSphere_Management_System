import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MapPinned, Plus, Send, Trash2 } from "lucide-react";

import { http } from "../../../../api/client";
import { resolveExpoId, writeStoredExpoId, expoPlanLabel } from "./expoSelection";
import { useAsync } from "../../../../hooks/useAsync";
import { useExpoLiveUpdates } from "../../../../hooks/useExpoLiveUpdates";
import { useToast } from "../../../../context/ToastContext";
import Loading from "../../../../components/Loading";
import Button from "../../../../components/Button";
import { EmptyState, ErrorState, Field, Modal, StatusBadge } from "../../../../components/Ui";
import { PanelIntro, friendlyError } from "../shared";
import {
    ConfirmDialog,
    FilterBar,
    FilterField,
    RowActionsMenu,
    WarningNote
} from "../admin/AdminUi";

const FloorPlanCanvas = lazy(() => import("../../../../components/FloorPlanCanvas"));

const floorPlanOf = (res) => {
    if (!res) return null;
    return res.floorPlan || res?.data?.floorPlan || null;
};

const defaultLayout = (index) => ({ x: 70 + (index % 6) * 130, y: 90 + Math.floor(index / 6) * 110, width: 90, height: 70, rotation: 0 });

export const OrganizerFloorPlansPanel = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const urlId = params.get("expo") || "";

    const [expoStats, setExpoStats] = useState({});
    const [statsLoaded, setStatsLoaded] = useState(false);
    const exposState = useAsync(() => http.get("/expos/my-expos"), []);
    const expos = exposState.data?.expos || [];

    const exposReady = !exposState.loading && !exposState.error;
    const effectiveId = exposReady ? resolveExpoId(urlId, expos) : "";
    const expoId = effectiveId;

    useEffect(() => {
        if (!exposReady) return;
        if (effectiveId !== urlId) {
            setParams((prev) => {
                const next = new URLSearchParams(prev);
                if (effectiveId) next.set("expo", effectiveId);
                else next.delete("expo");
                return next;
            }, { replace: true });
        }
        // Only a URL-specified expo becomes the remembered selection; the
        // automatic first-plan default should not override "All expos" elsewhere.
        if (effectiveId === urlId) writeStoredExpoId(effectiveId);
    }, [exposReady, effectiveId, urlId, setParams]);

    const [floorPlan, setFloorPlan] = useState(null);
    const [halls, setHalls] = useState([]);
    const [booths, setBooths] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState({ title: "Expo Floor Plan", status: "Draft", width: 900, height: 600 });
    const [confirm, setConfirm] = useState(null);
    const [saving, setSaving] = useState(false);

    const fetchBooths = useCallback(async (expoId) => {
        const items = [];
        let page = 1;
        let totalPages = 1;
        do {
            const res = await http.get("/booths", {
                params: { expoId, page, limit: 50, sortBy: "boothNumber", order: "asc" }
            });
            const payload = res.data || {};
            items.push(...(payload.items || res.booths || []));
            totalPages = payload.pagination?.totalPages || 1;
            page += 1;
        } while (page <= totalPages);
        return items;
    }, []);

    const load = useCallback(async () => {
        if (!expoId) {
            setFloorPlan(null); setHalls([]); setBooths([]); return;
        }
        setLoading(true); setError(null);
        try {
            const [planRes, hallsRes, expoBooths] = await Promise.all([
                http.get(`/floor-plans/expo/${expoId}`).catch((e) => (e.status === 404 ? null : Promise.reject(e))),
                http.get(`/halls/expo/${expoId}`).catch(() => ({ halls: [] })),
                fetchBooths(expoId),
            ]);
            const plan = floorPlanOf(planRes);
            setFloorPlan(plan);
            setHalls(hallsRes?.halls || []);
            setBooths(expoBooths);
            if (plan) {
                setForm({
                    title: plan.title || "Expo Floor Plan",
                    status: plan.status || "Draft",
                    width: plan.dimensions?.width || 900,
                    height: plan.dimensions?.height || 600,
                });
            }
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [expoId, fetchBooths]);

    useEffect(() => { load(); }, [load]);
    useExpoLiveUpdates(expoId, load);

    // Probe all owned expos so the dropdown shows which expos have no plan
    // yet. With no URL/stored selection, default to the first expo with a
    // floor plan, otherwise the first expo.
    useEffect(() => {
        if (!exposReady || statsLoaded || expos.length === 0) return;
        let cancelled = false;
        const probe = async () => {
            const results = await Promise.all(expos.map(async (item) => {
                const res = await http.get(`/floor-plans/expo/${item._id}`).catch(() => null);
                return { id: item._id, floorPlan: floorPlanOf(res) };
            }));
            if (cancelled) return;
            const stats = {};
            for (const result of results) stats[result.id] = { floorPlan: result.floorPlan };
            setExpoStats(stats);
            setStatsLoaded(true);
            if (!resolveExpoId(urlId, expos)) {
                const withPlan = results.find((result) => result.floorPlan);
                const defaultId = withPlan ? withPlan.id : results[0]?.id;
                if (defaultId) {
                    setParams((prev) => {
                        const next = new URLSearchParams(prev);
                        next.set("expo", defaultId);
                        return next;
                    }, { replace: true });
                }
            }
        };
        probe().catch(() => { if (!cancelled) setStatsLoaded(true); });
        return () => { cancelled = true; };
    }, [exposReady, statsLoaded, expos, urlId, setParams]);

    const selectExpo = (id) => {
        setParams((prev) => {
            const next = new URLSearchParams(prev);
            if (id) next.set("expo", id); else next.delete("expo");
            return next;
        });
        writeStoredExpoId(id || "");
    };

    const buildPayload = () => ({
        title: form.title,
        status: form.status,
        dimensions: { width: Number(form.width) || 900, height: Number(form.height) || 600 },
        zones: floorPlan?.zones || [],
        canvasSettings: floorPlan?.canvasSettings || { showGrid: true, gridSize: 40, backgroundColor: "#F5EAF4" },
        booths: booths.map((b, i) => ({
            booth: b._id,
            position: b.position || { x: defaultLayout(i).x, y: defaultLayout(i).y },
            size: b.layout?.width ? { width: b.layout.width, height: b.layout.height } : { width: defaultLayout(i).width, height: defaultLayout(i).height },
            rotation: b.layout?.rotation || 0,
        })),
    });

    const save = async (e) => {
        e.preventDefault();
        if (!expoId) return;
        setSaving(true);
        try {
            if (floorPlan?._id) {
                await http.patch(`/floor-plans/${floorPlan._id}`, buildPayload());
                toast.success("Floor plan updated.");
            } else {
                await http.post(`/floor-plans/expo/${expoId}`, buildPayload());
                toast.success("Floor plan created.");
            }
            setOpen(false);
            load();
        } catch (err) {
            toast.error(friendlyError(err, "Could not save this floor plan. Please try again."));
        } finally {
            setSaving(false);
        }
    };

    const submitConfirm = async () => {
        if (!confirm) return;
        setSaving(true);
        try {
            if (confirm.type === "publish") {
                await http.patch(`/floor-plans/${floorPlan._id}/publish`);
                toast.success("Floor plan published.");
            } else if (confirm.type === "delete") {
                await http.delete(`/floor-plans/${floorPlan._id}`);
                toast.success("Floor plan deleted.");
            }
            setConfirm(null);
            load();
        } catch (err) {
            toast.error(friendlyError(err, "Could not update this floor plan. Please try again."));
        } finally {
            setSaving(false);
        }
    };

    if (exposState.loading) return <Loading label="Loading expos..." />;
    if (exposState.error) return <div className="card"><ErrorState message={friendlyError(exposState.error, "We could not load your expos.")} onRetry={exposState.run} /></div>;

    if (expos.length === 0) {
        return (
            <div className="card">
                <EmptyState
                    icon={MapPinned}
                    title="No expos yet"
                    description="Create your first expo to get started."
                    action={<Button onClick={() => navigate("/dashboard?tab=expos")}>Create your first expo</Button>}
                />
            </div>
        );
    }

    const selectedExpoTitle = expoId
        ? (expos.find((item) => item._id === expoId)?.title || "selected expo")
        : "All expos";
    const expoHasPlan = (item) => {
        const info = expoStats[item._id];
        if (info) return Boolean(info.floorPlan);
        if (item._id === expoId) return Boolean(floorPlan);
        return false;
    };

    let switchFloorPlanExpoId = null;
    if (expoId) {
        for (const item of expos) {
            if (item._id !== expoId && expoStats[item._id]?.floorPlan) {
                switchFloorPlanExpoId = item._id;
                break;
            }
        }
    }
    const switchFloorPlanExpo = expos.find((item) => item._id === switchFloorPlanExpoId);

    return (
        <>
            <PanelIntro
                title="Floor plans"
                description="Create and publish a visual floor plan for your expo halls and booths."
                action={expoId ? (
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="secondary" onClick={() => setOpen(true)}><MapPinned className="h-4 w-4" />{floorPlan ? "Edit plan" : "Create plan"}</Button>
                        {floorPlan && (
                            <RowActionsMenu
                                label="Floor plan actions"
                                actions={[
                                    ...(floorPlan.status !== "Published"
                                        ? [{ key: "publish", label: "Publish plan", icon: Send, onSelect: () => setConfirm({ type: "publish" }) }]
                                        : []),
                                    { key: "delete", label: "Delete plan", icon: Trash2, danger: true, onSelect: () => setConfirm({ type: "delete" }) }
                                ]}
                            />
                        )}
                    </div>
                ) : null}
            />

            <div className="card mb-4 overflow-hidden">
                <FilterBar className="xl:!grid-cols-2">
                    <FilterField label="Expo">
                        <select className="input" aria-label="Filter by expo" value={expoId} onChange={(e) => selectExpo(e.target.value)}>
                            {expos.map((item) => <option key={item._id} value={item._id}>{expoPlanLabel(item, expoHasPlan(item))}</option>)}
                        </select>
                    </FilterField>
                    {floorPlan && (
                        <FilterField label="Status">
                            <div className="flex items-center gap-2 pt-1"><StatusBadge value={floorPlan.status} /><span className="text-xs text-muted">{halls.length} hall(s) · {booths.length} booth(s)</span></div>
                        </FilterField>
                    )}
                </FilterBar>
            </div>

            {loading ? (
                <Loading label="Loading floor plan..." />
            ) : error ? (
                <div className="card"><ErrorState message={friendlyError(error, "We could not load this floor plan.")} onRetry={load} /></div>
            ) : !floorPlan ? (
                switchFloorPlanExpoId ? (
                    <div className="card">
                        <EmptyState
                            icon={MapPinned}
                            title={`No floor plan for ${selectedExpoTitle}`}
                            description={`Expo: ${selectedExpoTitle}. ${selectedExpoTitle} has no floor plan yet, but ${switchFloorPlanExpo?.title} does.`}
                            action={<Button onClick={() => selectExpo(switchFloorPlanExpoId)}>Switch to {switchFloorPlanExpo?.title}</Button>}
                        />
                    </div>
                ) : (
                    <div className="card">
                        <EmptyState
                            icon={MapPinned}
                            title={`No floor plan for ${selectedExpoTitle}`}
                            description={`Expo: ${selectedExpoTitle}. Create a floor plan to visualize halls and booths for this expo.`}
                            action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Create floor plan</Button>}
                        />
                    </div>
                )
            ) : (
                <Suspense fallback={<Loading label="Loading floor plan..." />}>
                    <FloorPlanCanvas floorPlan={floorPlan} halls={halls} booths={booths} organizerView />
                </Suspense>
            )}

            <Modal open={open} onClose={() => { if (!saving) setOpen(false); }} title={floorPlan ? "Edit floor plan" : "Create floor plan"}>
                <form className="space-y-4" onSubmit={save}>
                    <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} /></Field>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Field label="Status">
                            <select className="input" value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
                                <option value="Draft">Draft</option>
                                <option value="Published">Published</option>
                            </select>
                        </Field>
                        <Field label="Width"><input className="input" type="number" min="400" value={form.width} onChange={(e) => setForm((p) => ({ ...p, width: e.target.value }))} /></Field>
                        <Field label="Height"><input className="input" type="number" min="300" value={form.height} onChange={(e) => setForm((p) => ({ ...p, height: e.target.value }))} /></Field>
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(confirm)}
                onClose={() => { if (!saving) setConfirm(null); }}
                title={confirm?.type === "publish" ? "Publish this floor plan?" : "Delete this floor plan?"}
                description={floorPlan?.title}
                confirmLabel={confirm?.type === "publish" ? "Publish" : "Delete"}
                confirmVariant={confirm?.type === "publish" ? "primary" : "danger"}
                icon={confirm?.type === "publish" ? Send : Trash2}
                onConfirm={submitConfirm}
                busy={saving}
            >
                <div className="space-y-3">
                    <p className="text-sm text-muted">
                        {confirm?.type === "publish"
                            ? "Publish this floor plan so visitors can view it on the public expo page?"
                            : "Delete this floor plan? This action cannot be undone."}
                    </p>
                    {confirm?.type === "publish" && (
                        <WarningNote>Exhibitors and attendees will see the current booth layout.</WarningNote>
                    )}
                </div>
            </ConfirmDialog>
        </>
    );
};

export default OrganizerFloorPlansPanel;
