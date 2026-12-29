import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    AlertTriangle,
    CalendarDays,
    Eye,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Trash2
} from "lucide-react";

import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import { useExpoLiveUpdates } from "../../../../hooks/useExpoLiveUpdates";
import { resolveExpoId, writeStoredExpoId, expoCountLabel } from "./expoSelection";
import { useToast } from "../../../../context/ToastContext";
import Loading from "../../../../components/Loading";
import Button from "../../../../components/Button";
import { EmptyState, ErrorState, Field, Modal, StatusBadge } from "../../../../components/Ui";
import { formatDate, formatDateTime, toLocalInput } from "../../../../utils/format";
import { PanelIntro, ResponsiveTable, friendlyError } from "../shared";
import {
    ConfirmDialog,
    FilterAction,
    FilterBar,
    FilterField,
    RowActionsMenu,
    SideDrawer
} from "../admin/AdminUi";

const empty = {
    expo: "",
    title: "",
    description: "",
    speaker: "",
    location: "",
    startTime: "",
    endTime: "",
    capacity: 50,
    status: "Scheduled"
};

const STATUSES = ["Scheduled", "Ongoing", "Completed", "Cancelled"];

const startOfDay = (value) => {
    const date = new Date(value);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const endOfDay = (value) => {
    const date = new Date(value);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
};

const validateSessionForm = (form = {}, expo, requireExpo = false) => {
    const errors = {};
    if (requireExpo && !String(form.expo ?? "").trim()) errors.expo = "Choose an expo.";
    const title = String(form.title ?? "").trim();
    if (!title) errors.title = "Title is required.";
    else if (title.length < 3) errors.title = "Title must be at least 3 characters.";
    else if (title.length > 150) errors.title = "Title cannot exceed 150 characters.";

    const description = String(form.description ?? "").trim();
    if (!description) errors.description = "Description is required.";
    else if (description.length > 2000) errors.description = "Description cannot exceed 2000 characters.";

    if (!String(form.speaker ?? "").trim()) errors.speaker = "Choose a speaker.";

    const location = String(form.location ?? "").trim();
    if (!location) errors.location = "Location is required.";
    else if (location.length > 150) errors.location = "Location cannot exceed 150 characters.";

    const rawStart = String(form.startTime ?? "").trim();
    const start = rawStart ? new Date(rawStart) : null;
    if (!rawStart) errors.startTime = "Start time is required.";
    else if (Number.isNaN(start.getTime())) errors.startTime = "Enter a valid start time.";

    const rawEnd = String(form.endTime ?? "").trim();
    const end = rawEnd ? new Date(rawEnd) : null;
    if (!rawEnd) errors.endTime = "End time is required.";
    else if (Number.isNaN(end.getTime())) errors.endTime = "Enter a valid end time.";

    const rawCapacity = String(form.capacity ?? "").trim();
    if (!rawCapacity) {
        errors.capacity = "Capacity is required.";
    } else if (!Number.isFinite(Number(rawCapacity)) || Number(rawCapacity) < 1) {
        errors.capacity = "Capacity must be at least 1.";
    }

    if (!errors.startTime && !errors.endTime) {
        if (end <= start) {
            errors.endTime = "End time must be after the start time.";
        } else if (expo?.startDate && expo?.endDate) {
            const expoStart = startOfDay(expo.startDate);
            const expoEnd = endOfDay(expo.endDate);
            if (start < expoStart || end > expoEnd) {
                const message = `Session must be scheduled within the expo dates (${expoStart.toLocaleDateString()} to ${expoEnd.toLocaleDateString()}).`;
                if (start < expoStart || start > expoEnd) errors.startTime = message;
                else errors.endTime = message;
            }
        }
    }
    return errors;
};

/* Existing sessions can predate the expo-date validation. Flag any that sit
   outside their expo's start/end dates so the organizer can spot and fix them. */
const isOutsideExpoDates = (session, expo) => {
    if (!expo?.startDate || !expo?.endDate) return false;
    const start = new Date(session?.startTime);
    if (Number.isNaN(start.getTime())) return false;
    const rawEnd = session?.endTime ? new Date(session.endTime) : start;
    const end = Number.isNaN(rawEnd.getTime()) ? start : rawEnd;
    const expoStart = startOfDay(expo.startDate);
    const expoEnd = endOfDay(expo.endDate);
    return start < expoStart || end > expoEnd;
};

const speakerIdOf = (session) => {
    const value = session?.speaker;
    if (!value) return "";
    return typeof value === "object" ? String(value._id || "") : String(value);
};

const extractSessions = (res) => {
    if (!res) return [];
    const data = res?.data ?? res;
    return data?.sessions || data?.data?.sessions || [];
};

const recExpoId = (session) => (session?.expo?._id ? String(session.expo._id) : (session?.expo ? String(session.expo) : null));

const speakerName = (speaker) => {
    if (!speaker) return "Unassigned";
    return speaker.fullName || "Unassigned";
};

export const OrganizerSessionsPanel = () => {
    const toast = useToast();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const urlId = params.get("expo") || "";
    const [sessions, setSessions] = useState([]);
    const [speakers, setSpeakers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(empty);
    const [saving, setSaving] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [details, setDetails] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const formRefs = useRef({});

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
        if (effectiveId) writeStoredExpoId(effectiveId);
    }, [exposReady, effectiveId, urlId, setParams]);

    // Load all sessions of this organizer's expos; ownership is enforced server-side.
    const load = useCallback(async () => {
        setLoading(true); setError(null);
        try {
            const sessionData = await http.get("/sessions");
            setSessions(extractSessions(sessionData));
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);
    useExpoLiveUpdates(expoId, load);

    // Load speakers for the active expo, or for the expo chosen in the form
    // when "All expos" is selected.
    useEffect(() => {
        const speakerExpoId = expoId || (open ? form.expo : "");
        if (!speakerExpoId) { setSpeakers([]); return; }
        let cancelled = false;
        http.get(`/speakers/expo/${speakerExpoId}`)
            .then((data) => { if (!cancelled) setSpeakers(data?.speakers || []); })
            .catch(() => { if (!cancelled) setSpeakers([]); });
        return () => { cancelled = true; };
    }, [expoId, open, form.expo]);

    const selectExpo = (id) => {
        setParams((prev) => {
            const next = new URLSearchParams(prev);
            if (id) next.set("expo", id); else next.delete("expo");
            return next;
        });
        writeStoredExpoId(id || "");
    };

    const activeSpeakers = useMemo(
        () => speakers.filter((speaker) => speaker.status !== "Inactive"),
        [speakers]
    );

    const visible = useMemo(() => {
        if (!expoId) return sessions;
        return sessions.filter((s) => recExpoId(s) === expoId);
    }, [sessions, expoId]);

    const expoCounts = useMemo(() => {
        const counts = {};
        for (const s of sessions) {
            const id = recExpoId(s);
            if (id) counts[id] = (counts[id] || 0) + 1;
        }
        return counts;
    }, [sessions]);

    const expoById = useMemo(() => {
        const map = new Map();
        for (const item of expos) map.set(String(item._id), item);
        return map;
    }, [expos]);

    const expoTitleOf = (s) => {
        if (s?.expo?.title) return s.expo.title;
        const id = recExpoId(s);
        if (id && expoById.has(id)) return expoById.get(id).title;
        return "—";
    };

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase();
        return visible.filter((session) => {
            if (status && session.status !== status) return false;
            if (!term) return true;
            return [
                session.title,
                session.description,
                session.location,
                session.speaker?.fullName,
                session.speaker?.designation,
                session.speaker?.organization,
                session.status,
                session.expo?.title
            ].some((value) => String(value || "").toLowerCase().includes(term));
        });
    }, [visible, search, status]);

    const selectedExpo = expos.find((item) => item._id === expoId);
    const selectedExpoTitle = expoId
        ? (selectedExpo?.title || "selected expo")
        : "All expos";
    const filterSummary = [
        `Expo: ${selectedExpoTitle}`,
        search.trim() ? `Search: "${search.trim()}"` : null,
        status ? `Status: ${status}` : null
    ].filter(Boolean).join(" · ");

    const hasFilters = Boolean(search.trim() || status || expoId);
    const clearFilters = () => { setSearch(""); setStatus(""); selectExpo(""); };

    const formExpo = expos.find((item) => String(item._id) === String(form.expo));
    const otherExpo = useMemo(() => {
        if (!expoId) return null;
        return expos.find((item) => String(item._id) !== expoId && (expoCounts[String(item._id)] || 0) > 0) || null;
    }, [expos, expoId, expoCounts]);

    const openCreate = () => { setEditing(null); setForm({ ...empty, expo: expoId || "" }); setFieldErrors({}); setOpen(true); };
    const openEdit = (s) => {
        setEditing(s);
        setForm({
            expo: recExpoId(s) || expoId || "",
            title: s.title || "",
            description: s.description || "",
            speaker: speakerIdOf(s),
            location: s.location || "",
            startTime: toLocalInput(s.startTime),
            endTime: toLocalInput(s.endTime),
            capacity: s.capacity ?? 50,
            status: s.status || "Scheduled"
        });
        setFieldErrors({});
        setOpen(true);
    };

    const closeForm = () => {
        if (saving) return;
        setOpen(false);
        setEditing(null);
        setFieldErrors({});
    };

    const save = async (e) => {
        e.preventDefault();
        const targetExpoId = expoId || form.expo;
        const errors = validateSessionForm(form, expoId ? selectedExpo : formExpo, !expoId);
        setFieldErrors(errors);
        const firstInvalid = Object.keys(errors)[0];
        if (firstInvalid) {
            formRefs.current[firstInvalid]?.focus?.();
            formRefs.current[firstInvalid]?.scrollIntoView?.({ block: "center", behavior: "smooth" });
            return;
        }
        const capacity = Number(form.capacity);
        setSaving(true);
        try {
            const payload = {
                title: form.title.trim(),
                description: form.description.trim(),
                topic: form.title.trim(),
                speaker: form.speaker || undefined,
                location: form.location.trim(),
                capacity,
                status: form.status,
                expo: targetExpoId,
                startTime: form.startTime ? new Date(form.startTime).toISOString() : undefined,
                endTime: form.endTime ? new Date(form.endTime).toISOString() : undefined
            };
            if (editing) {
                await http.put(`/sessions/${editing._id}`, payload);
                toast.success("Session updated.");
            } else {
                await http.post("/sessions", payload);
                toast.success("Session created.");
            }
            closeForm();
            load();
        } catch (err) {
            toast.error(friendlyError(err, "Could not save this session. Check the details and try again."));
        } finally {
            setSaving(false);
        }
    };

    const remove = async () => {
        if (!deleteTarget) return;
        setSaving(true);
        try {
            await http.delete(`/sessions/${deleteTarget._id}`);
            toast.success("Session deleted.");
            setDeleteTarget(null);
            setDetails(null);
            load();
        } catch (err) {
            toast.error(friendlyError(err, "Could not delete this session. Please try again."));
        } finally {
            setSaving(false);
        }
    };

    const set = (k) => (e) => {
        const value = e.target.value;
        setForm((p) => ({ ...p, [k]: value }));
        setFieldErrors((prev) => {
            const keys = k === "startTime" || k === "endTime" ? ["startTime", "endTime"] : [k];
            if (!keys.some((key) => prev[key])) return prev;
            const next = { ...prev };
            keys.forEach((key) => delete next[key]);
            return next;
        });
    };

    const fieldProps = (name) => ({
        ref: (node) => {
            formRefs.current[name] = node;
        },
        id: `session-${name}`,
        name,
        className: `input${fieldErrors[name] ? " input-invalid" : ""}`,
        "aria-invalid": fieldErrors[name] ? "true" : undefined,
        "aria-describedby": fieldErrors[name] ? `session-${name}-error` : undefined
    });

    if (exposState.loading) return <Loading label="Loading expos..." />;
    if (exposState.error) return <div className="card"><ErrorState message={friendlyError(exposState.error, "We could not load your expos.")} onRetry={exposState.run} /></div>;

    if (expos.length === 0) {
        return (
            <div className="card">
                <EmptyState
                    icon={CalendarDays}
                    title="No expos yet"
                    description="Create your first expo to get started."
                    action={<Button onClick={() => navigate("/dashboard?tab=expos")}>Create your first expo</Button>}
                />
            </div>
        );
    }

    return (
        <>
            <PanelIntro
                title="Speakers & sessions"
                description="Manage speakers and sessions for your expos."
                action={<Button onClick={openCreate} disabled={Boolean(expoId) && activeSpeakers.length === 0} title={expoId && activeSpeakers.length === 0 ? "Add a speaker for this expo before creating sessions" : "Add a session"}><Plus className="h-4 w-4" />Add session</Button>}
            />

            <div className="card overflow-hidden">
                <FilterBar className="xl:!grid-cols-5">
                    <FilterField label="Expo" className="xl:col-span-2">
                        <select className="input" aria-label="Filter by expo" value={expoId} onChange={(e) => selectExpo(e.target.value)}>
                            <option value="">All expos</option>
                            {expos.map((item) => <option key={item._id} value={item._id}>{expoCountLabel(item, expoCounts[String(item._id)] || 0)}</option>)}
                        </select>
                    </FilterField>
                    <FilterField label="Search">
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                            <input
                                className="input pl-9"
                                placeholder="Session or speaker..."
                                aria-label="Search sessions"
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
                    <span>Showing <span className="font-semibold text-heading">{filtered.length}</span> of <span className="font-semibold text-heading">{visible.length}</span> session(s)</span>
                    <span>
                        {activeSpeakers.length > 0
                            ? `${activeSpeakers.length} active speaker(s) available ${expoId ? "for this expo" : "for the chosen expo"}`
                            : expoId
                              ? "Add a speaker for this expo before scheduling sessions"
                              : ""}
                    </span>
                </div>

                {loading ? (
                    <Loading label="Loading sessions..." />
                ) : error ? (
                    <div className="p-4"><ErrorState message={friendlyError(error, "We could not load sessions for your expos.")} onRetry={load} /></div>
                ) : visible.length === 0 && otherExpo ? (
                    <div className="card">
                        <EmptyState
                            icon={CalendarDays}
                            title={`No sessions for ${selectedExpoTitle}`}
                            description={`Expo: ${selectedExpoTitle}. ${selectedExpoTitle} has no sessions, but ${otherExpo.title} does.`}
                            action={<Button onClick={() => selectExpo(otherExpo._id)}>Switch to {otherExpo.title}</Button>}
                        />
                    </div>
                ) : visible.length === 0 ? (
                    <EmptyState
                        icon={CalendarDays}
                        title={expoId ? `No sessions for ${selectedExpoTitle}` : "No sessions yet"}
                        description={`${filterSummary}. Create sessions for this expo schedule.`}
                        action={(!expoId || activeSpeakers.length > 0) ? <Button onClick={openCreate}><Plus className="h-4 w-4" />Add session</Button> : null}
                    />
                ) : filtered.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="No sessions match your filters"
                        description={`${filterSummary}. Try a different search, status, or expo.`}
                        action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
                    />
                ) : (
                    <ResponsiveTable
                        headers={expoId
                            ? ["Session", "Speaker", "Time", "Status", "Actions"]
                            : ["Session", "Expo", "Speaker", "Time", "Status", "Actions"]}
                        minWidth={900}
                        caption="Expo sessions"
                    >
                        {filtered.map((s) => {
                            const rowExpo = expoId
                                ? selectedExpo
                                : (s.expo?._id ? s.expo : expoById.get(recExpoId(s)));
                            const outsideExpoDates = isOutsideExpoDates(s, rowExpo);
                            return (
                            <tr key={s._id} className="hover:bg-app/60">
                                <td className="px-4 py-2.5">
                                    <p className="max-w-[280px] font-semibold text-heading" title={s.title}>{s.title}</p>
                                    <p className="mt-0.5 text-xs text-muted">{s.location || "—"}</p>
                                </td>
                                {!expoId && <td className="whitespace-nowrap px-4 py-2.5 text-[13px] text-slate-700">{expoTitleOf(s)}</td>}
                                <td className="px-4 py-2.5">
                                    <p className="text-[13px] text-slate-700">{s.speaker?.fullName || "Unassigned"}</p>
                                    <p className="mt-0.5 text-xs text-muted">{s.speaker?.designation || s.speaker?.organization || ""}</p>
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted">
                                    <div>{formatDateTime(s.startTime)}</div>
                                    {outsideExpoDates && (
                                        <p
                                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700"
                                            title={rowExpo?.startDate && rowExpo?.endDate ? `Outside expo dates: ${formatDate(rowExpo.startDate)} to ${formatDate(rowExpo.endDate)}` : undefined}
                                        >
                                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                            Outside expo dates
                                        </p>
                                    )}
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5"><StatusBadge value={s.status || "Scheduled"} /></td>
                                <td className="whitespace-nowrap px-4 py-2.5">
                                    <div className="flex flex-nowrap items-center gap-1.5">
                                        <Button variant="secondary" size="sm" icon={Eye} onClick={() => setDetails(s)}>
                                            View details
                                        </Button>
                                        <RowActionsMenu
                                            label={`Actions for ${s.title}`}
                                            actions={[
                                                { key: "edit", label: "Edit session", icon: Pencil, onSelect: () => openEdit(s) },
                                                { key: "delete", label: "Delete session", icon: Trash2, danger: true, onSelect: () => setDeleteTarget(s) }
                                            ]}
                                        />
                                    </div>
                                </td>
                            </tr>
                            );
                        })}
                    </ResponsiveTable>
                )}
            </div>

            <SideDrawer
                open={Boolean(details)}
                onClose={() => setDetails(null)}
                title="Session details"
                description={details ? `${details.status || "Scheduled"} · ${formatDateTime(details.startTime)}` : undefined}
                footer={
                    details ? (
                        <>
                            <Button variant="secondary" size="sm" onClick={() => setDetails(null)}>Close</Button>
                            <Button variant="primary" size="sm" icon={Pencil} onClick={() => openEdit(details)}>Edit session</Button>
                        </>
                    ) : null
                }
            >
                {details && (
                    <div className="space-y-4">
                        <div>
                            <p className="text-base font-bold text-heading">{details.title}</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                                <StatusBadge value={details.status || "Scheduled"} />
                            </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Speaker</p>
                                <p className="text-sm font-semibold text-heading">{speakerName(details.speaker)}</p>
                                {details.speaker?.designation && (
                                    <p className="text-xs text-slate-500">{details.speaker.designation}</p>
                                )}
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Location</p>
                                <p className="text-sm font-semibold text-heading">{details.location || "—"}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Starts</p>
                                <p className="text-sm font-semibold text-heading">{formatDateTime(details.startTime)}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Ends</p>
                                <p className="text-sm font-semibold text-heading">{formatDateTime(details.endTime)}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Capacity</p>
                                <p className="text-sm font-semibold text-heading">{details.capacity ?? "—"}</p>
                            </div>
                            {details.speaker?.organization && (
                                <div className="rounded-xl bg-app p-3">
                                    <p className="text-xs text-muted">Organization</p>
                                    <p className="text-sm font-semibold text-heading">{details.speaker.organization}</p>
                                </div>
                            )}
                        </div>
                        <div>
                            <p className="mb-1 text-xs font-semibold text-slate-700">Description</p>
                            <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">
                                {details.description || "No description provided."}
                            </p>
                        </div>
                    </div>
                )}
            </SideDrawer>

            <Modal open={open} onClose={closeForm} title={editing ? "Edit session" : "Add session"}>
                <form className="space-y-4" onSubmit={save} noValidate>
                    {!expoId && (
                        <Field label="Expo" labelFor="session-expo" required error={fieldErrors.expo} errorId="session-expo-error">
                            <select
                                {...fieldProps("expo")}
                                value={form.expo}
                                onChange={(e) => { set("expo")(e); setForm((p) => ({ ...p, speaker: "" })); }}
                                aria-label="Choose expo for session"
                            >
                                <option value="">Choose an expo</option>
                                {expos.map((item) => <option key={item._id} value={item._id}>{expoCountLabel(item, expoCounts[String(item._id)] || 0)}</option>)}
                            </select>
                        </Field>
                    )}
                    <Field label="Title" labelFor="session-title" required error={fieldErrors.title} errorId="session-title-error">
                        <input {...fieldProps("title")} value={form.title} maxLength={150} onChange={set("title")} />
                    </Field>
                    <Field label="Description" labelFor="session-description" required error={fieldErrors.description} errorId="session-description-error">
                        <textarea
                            {...fieldProps("description")}
                            className={`input min-h-24${fieldErrors.description ? " input-invalid" : ""}`}
                            value={form.description}
                            onChange={set("description")}
                        />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Speaker" labelFor="session-speaker" required error={fieldErrors.speaker} errorId="session-speaker-error">
                            <select {...fieldProps("speaker")} value={form.speaker} onChange={set("speaker")} aria-label="Assign speaker">
                                <option value="">No speaker assigned</option>
                                {activeSpeakers.map((speaker) => (
                                    <option key={speaker._id} value={speaker._id}>
                                        {speaker.fullName}{speaker.designation ? ` — ${speaker.designation}` : ""}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Location" labelFor="session-location" required error={fieldErrors.location} errorId="session-location-error">
                            <input {...fieldProps("location")} value={form.location} maxLength={150} onChange={set("location")} />
                        </Field>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Start time" labelFor="session-startTime" required error={fieldErrors.startTime} errorId="session-startTime-error" className="min-w-0">
                            <input {...fieldProps("startTime")} className={`input min-w-0${fieldErrors.startTime ? " input-invalid" : ""}`} type="datetime-local" value={form.startTime} onChange={set("startTime")} />
                        </Field>
                        <Field label="End time" labelFor="session-endTime" required error={fieldErrors.endTime} errorId="session-endTime-error" className="min-w-0">
                            <input {...fieldProps("endTime")} className={`input min-w-0${fieldErrors.endTime ? " input-invalid" : ""}`} type="datetime-local" value={form.endTime} onChange={set("endTime")} />
                        </Field>
                    </div>
                    {(expoId ? selectedExpo : formExpo)?.startDate && (
                        <p className="text-xs text-muted">
                            Sessions must fall within the expo dates: {formatDate((expoId ? selectedExpo : formExpo).startDate)} to {formatDate((expoId ? selectedExpo : formExpo).endDate)}.
                        </p>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Capacity" labelFor="session-capacity" required error={fieldErrors.capacity} errorId="session-capacity-error">
                            <input {...fieldProps("capacity")} type="number" min="1" step="1" value={form.capacity} onChange={set("capacity")} />
                        </Field>
                        <Field label="Status" labelFor="session-status">
                            <select id="session-status" className="input" value={form.status} onChange={set("status")}>
                                {STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
                            </select>
                        </Field>
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={closeForm}>Cancel</Button>
                        <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                onClose={() => { if (!saving) setDeleteTarget(null); }}
                title="Delete session?"
                description={deleteTarget?.title}
                confirmLabel="Delete"
                confirmVariant="danger"
                icon={Trash2}
                onConfirm={remove}
                busy={saving}
            >
                <p className="text-sm text-muted">
                    Delete <span className="font-medium text-heading">{deleteTarget?.title}</span>? This action cannot be undone.
                </p>
            </ConfirmDialog>
        </>
    );
};

export default OrganizerSessionsPanel;
