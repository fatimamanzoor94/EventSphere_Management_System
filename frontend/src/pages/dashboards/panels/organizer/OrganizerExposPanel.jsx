import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    CalendarDays,
    CheckCircle2,
    Eye,
    FilePlus2,
    Pencil,
    Plus,
    Radio,
    RotateCcw,
    Search,
    Trash2
} from "lucide-react";

import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import { useToast } from "../../../../context/ToastContext";
import Loading from "../../../../components/Loading";
import Button from "../../../../components/Button";
import { EmptyState, ErrorState, Field, Modal, StatusBadge } from "../../../../components/Ui";
import { formatDate, formatDateTime, toLocalInput } from "../../../../utils/format";
import { EXPO_CATEGORIES, normalizeText, validateExpo } from "../../../../utils/validators";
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

const emptyExpo = {
    title: "",
    description: "",
    category: "Technology",
    venue: "",
    city: "",
    startDate: "",
    endDate: "",
    registrationDeadline: "",
    bannerImage: ""
};

const STATUSES = ["Draft", "Published", "Cancelled", "Completed"];

/* Defensive text coercion: records with missing or non-string fields must
 * never render an object as a React child or break the page. */
const safeText = (value, fallback = "") => {
    if (typeof value === "string") return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    return fallback;
};

const toForm = (expo) => {
    const category = safeText(expo?.category);
    return {
        title: safeText(expo?.title),
        description: safeText(expo?.description),
        category: EXPO_CATEGORIES.includes(category) ? category : (EXPO_CATEGORIES[0] || "Technology"),
        venue: safeText(expo?.venue),
        city: safeText(expo?.city),
        startDate: toLocalInput(expo?.startDate),
        endDate: toLocalInput(expo?.endDate),
        registrationDeadline: toLocalInput(expo?.registrationDeadline),
        bannerImage: safeText(expo?.bannerImage)
    };
};

const toPayload = (form) => ({
    title: normalizeText(form.title),
    description: normalizeText(form.description),
    category: form.category,
    venue: normalizeText(form.venue),
    city: normalizeText(form.city),
    startDate: form.startDate ? new Date(form.startDate).toISOString() : "",
    endDate: form.endDate ? new Date(form.endDate).toISOString() : "",
    registrationDeadline: form.registrationDeadline ? new Date(form.registrationDeadline).toISOString() : "",
    bannerImage: normalizeText(form.bannerImage)
});

export const OrganizerExposPanel = () => {
    const toast = useToast();
    const [params, setParams] = useSearchParams();
    const { data, loading, error, run } = useAsync(() => http.get("/expos/my-expos"), []);
    const expos = useMemo(
        () => (Array.isArray(data?.expos) ? data.expos.filter((expo) => expo && typeof expo === "object") : []),
        [data]
    );

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyExpo);
    const [saving, setSaving] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [details, setDetails] = useState(null);
    const [confirm, setConfirm] = useState(null);

    const stats = useMemo(() => {
        const total = expos.length;
        const published = expos.filter((e) => e.status === "Published").length;
        const draft = expos.filter((e) => e.status === "Draft").length;
        return { total, published, draft };
    }, [expos]);

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase();
        return expos.filter((expo) => {
            if (status && expo.status !== status) return false;
            if (!term) return true;
            return [expo.title, expo.category, expo.city, expo.venue, expo.status]
                .some((value) => String(value || "").toLowerCase().includes(term));
        });
    }, [expos, search, status]);

    const hasFilters = Boolean(search.trim() || status);
    const clearFilters = () => { setSearch(""); setStatus(""); };

    const openCreate = () => {
        setEditing(null);
        setForm(emptyExpo);
        setFieldErrors({});
        setOpen(true);
    };

    const openEdit = (expo) => {
        setEditing(expo);
        setForm(toForm(expo));
        setFieldErrors({});
        setOpen(true);
    };

    const closeModal = () => {
        if (saving) return;
        setOpen(false);
        setEditing(null);
        setFieldErrors({});
    };

    const save = async (event) => {
        event.preventDefault();
        const payload = toPayload(form);
        const errors = validateExpo(payload);
        setFieldErrors(errors);
        const firstInvalid = Object.keys(errors)[0];
        if (firstInvalid) {
            toast.error("Please correct the highlighted fields.");
            document.getElementById(`expo-${firstInvalid}`)?.focus?.();
            return;
        }
        setSaving(true);
        try {
            if (editing) {
                await http.put(`/expos/${editing._id}`, payload);
                toast.success("Expo updated.");
            } else {
                await http.post("/expos", payload);
                toast.success("Expo created.");
            }
            setOpen(false);
            setEditing(null);
            run();
        } catch (err) {
            const serverErrors = err?.data?.errors;
            if (serverErrors && typeof serverErrors === "object") {
                setFieldErrors((prev) => ({ ...prev, ...serverErrors }));
            }
            toast.error(friendlyError(err, "Could not save this expo. Check the details and try again."));
        } finally {
            setSaving(false);
        }
    };

    const submitConfirm = async () => {
        if (!confirm) return;
        setSaving(true);
        try {
            const { type, expo } = confirm;
            if (type === "publish") {
                await http.patch(`/expos/${expo._id}/publish`);
                toast.success("Expo published.");
            } else if (type === "unpublish") {
                await http.patch(`/expos/${expo._id}/unpublish`);
                toast.success("Expo unpublished.");
            } else if (type === "delete") {
                await http.delete(`/expos/${expo._id}`);
                toast.success("Expo deleted.");
                if (params.get("expo") === expo._id) {
                    const next = new URLSearchParams(params);
                    next.delete("expo");
                    setParams(next);
                }
            }
            setConfirm(null);
            setDetails(null);
            run();
        } catch (err) {
            toast.error(friendlyError(err, "Could not complete this action. Check the expo details and try again."));
        } finally {
            setSaving(false);
        }
    };

    const set = (key) => (event) => {
        const value = event.target.value;
        setForm((prev) => ({ ...prev, [key]: value }));
        setFieldErrors((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const fieldClass = (key, extra = "") =>
        `input${extra ? ` ${extra}` : ""}${fieldErrors[key] ? " input-invalid" : ""}`;
    const fieldAria = (key) => ({
        "aria-invalid": fieldErrors[key] ? "true" : undefined,
        "aria-describedby": fieldErrors[key] ? `expo-${key}-error` : undefined
    });

    if (loading) return <Loading label="Loading expos..." />;
    if (error) return <div className="card"><ErrorState message={friendlyError(error, "We could not load your expos.")} onRetry={run} /></div>;

    const confirmTitle = {
        publish: "Publish this expo?",
        unpublish: "Unpublish this expo?",
        delete: "Delete this expo?"
    };
    const confirmExpoTitle = confirm ? safeText(confirm.expo?.title, "Untitled expo") : "";
    const detailsTitle = details ? safeText(details.title, "Untitled expo") : "";
    const detailsCategory = details ? safeText(details.category, "—") || "—" : "—";
    const detailsStatus = details ? safeText(details.status, "Draft") || "Draft" : "Draft";
    const detailsIsDraft = Boolean(details) && detailsStatus.toLowerCase() === "draft";

    return (
        <>
            <PanelIntro
                title="My expos"
                description="Create, update, publish and manage the expos you organize."
                action={<Button onClick={openCreate}><Plus className="h-4 w-4" />Create expo</Button>}
            />

            <div className="mb-4 grid gap-4 sm:grid-cols-3">
                <div className="card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Total</p><p className="mt-1 text-2xl font-bold text-heading">{stats.total}</p></div>
                <div className="card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Published</p><p className="mt-1 text-2xl font-bold text-heading">{stats.published}</p></div>
                <div className="card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Drafts</p><p className="mt-1 text-2xl font-bold text-heading">{stats.draft}</p></div>
            </div>

            <div className="card overflow-hidden">
                <FilterBar className="xl:!grid-cols-4">
                    <FilterField label="Search" className="xl:col-span-2">
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                            <input
                                className="input pl-9"
                                placeholder="Search title, city, venue or category..."
                                aria-label="Search my expos"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                            />
                        </div>
                    </FilterField>
                    <FilterField label="Status">
                        <select
                            className="input"
                            aria-label="Filter by status"
                            value={status}
                            onChange={(event) => setStatus(event.target.value)}
                        >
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
                    <span>Showing <span className="font-semibold text-heading">{filtered.length}</span> of <span className="font-semibold text-heading">{expos.length}</span> expo(s)</span>
                    <span>Use the ⋯ menu for publishing and deletion.</span>
                </div>

                {expos.length === 0 ? (
                    <EmptyState icon={FilePlus2} title="No expos yet" description="Create your first expo to start managing halls, booths and applications." action={<Button onClick={openCreate}><Plus className="h-4 w-4" />Create expo</Button>} />
                ) : filtered.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="No expos match your filters"
                        description="Try a different search or status."
                        action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
                    />
                ) : (
                    <ResponsiveTable headers={["Expo", "Category", "Schedule", "City", "Status", "Actions"]} minWidth={960} caption="My expos">
                        {filtered.map((expo) => {
                            const title = safeText(expo.title, "Untitled expo");
                            const category = safeText(expo.category, "—") || "—";
                            const city = safeText(expo.city, "—") || "—";
                            const venue = safeText(expo.venue, "—") || "—";
                            return (
                            <tr key={expo._id} className="hover:bg-app/60">
                                <td className="px-4 py-2.5">
                                    <p className="max-w-[260px] font-semibold text-heading" title={title}>{title}</p>
                                    <p className="mt-0.5 text-xs text-muted">{venue}</p>
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5">
                                    <span
                                        className="badge bg-slate-100 text-slate-600"
                                        title={category !== "—" ? `Category: ${category}` : "No category set"}
                                    >
                                        {category}
                                    </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted">
                                    <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{formatDate(expo.startDate)} – {formatDate(expo.endDate)}</span>
                                </td>
                                <td className="px-4 py-2.5 text-sm text-muted">{city}</td>
                                <td className="whitespace-nowrap px-4 py-2.5"><StatusBadge value={safeText(expo.status, "Draft")} /></td>
                                <td className="whitespace-nowrap px-4 py-2.5">
                                    <div className="flex flex-nowrap items-center gap-1.5">
                                        <Button variant="secondary" size="sm" icon={Eye} onClick={() => setDetails(expo)}>
                                            View details
                                        </Button>
                                        <RowActionsMenu
                                            label={`Actions for ${title}`}
                                            actions={[
                                                { key: "edit", label: "Edit expo", icon: Pencil, onSelect: () => openEdit(expo) },
                                                expo.status === "Published"
                                                    ? { key: "unpublish", label: "Unpublish", icon: Radio, danger: true, onSelect: () => setConfirm({ type: "unpublish", expo }) }
                                                    : { key: "publish", label: "Publish", icon: CheckCircle2, onSelect: () => setConfirm({ type: "publish", expo }) },
                                                { key: "delete", label: "Delete expo", icon: Trash2, danger: true, onSelect: () => setConfirm({ type: "delete", expo }) }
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
                title="Expo details"
                description={details ? `${detailsCategory} · ${detailsStatus}` : undefined}
                footer={
                    details ? (
                        <>
                            {detailsIsDraft && (
                                <p className="mr-auto text-xs font-medium text-muted">
                                    Publish to view the public page
                                </p>
                            )}
                            <Button variant="secondary" size="sm" onClick={() => setDetails(null)}>Close</Button>
                            {detailsIsDraft ? (
                                <Button
                                    variant="primary"
                                    size="sm"
                                    disabled
                                    title="Publish to view the public page"
                                >
                                    Open public page
                                </Button>
                            ) : (
                                <Button variant="primary" size="sm" as={Link} to={`/expos/${details._id}`} onClick={() => setDetails(null)}>
                                    Open public page
                                </Button>
                            )}
                        </>
                    ) : null
                }
            >
                {details && (
                    <div className="space-y-4">
                        <div>
                            <p className="text-base font-bold text-heading">{detailsTitle}</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                                <StatusBadge value={detailsStatus} />
                                <span className="badge bg-slate-100 text-slate-600">{detailsCategory}</span>
                            </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Venue</p>
                                <p className="text-sm font-semibold text-heading">{safeText(details.venue, "—") || "—"}</p>
                                <p className="text-xs text-slate-500">{safeText(details.city, "—") || "—"}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Dates</p>
                                <p className="text-sm font-semibold text-heading">{formatDate(details.startDate)} – {formatDate(details.endDate)}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Registration deadline</p>
                                <p className="text-sm font-semibold text-heading">{details.registrationDeadline ? formatDateTime(details.registrationDeadline) : "—"}</p>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <p className="text-xs text-muted">Category</p>
                                <p className="text-sm font-semibold text-heading">{detailsCategory}</p>
                            </div>
                        </div>
                        <div>
                            <p className="mb-1 text-xs font-semibold text-slate-700">Description</p>
                            <p className="whitespace-pre-wrap break-words rounded-xl bg-app p-3 text-sm leading-relaxed text-slate-700">
                                {safeText(details.description, "No description provided.") || "No description provided."}
                            </p>
                        </div>
                    </div>
                )}
            </SideDrawer>

            <Modal open={open} onClose={closeModal} title={editing ? "Edit expo" : "Create expo"}>
                {editing && !EXPO_CATEGORIES.includes(editing.category) && (
                    <WarningNote className="mb-3">
                        This expo has an invalid category ({safeText(editing.category, "unknown")}). Choose a valid category and save to fix it.
                    </WarningNote>
                )}
                <form className="space-y-4" onSubmit={save} noValidate>
                    <Field label="Title" labelFor="expo-title" required error={fieldErrors.title} errorId="expo-title-error">
                        <input id="expo-title" className={fieldClass("title")} value={form.title} {...fieldAria("title")} onChange={set("title")} />
                    </Field>
                    <Field label="Description" labelFor="expo-description" required error={fieldErrors.description} errorId="expo-description-error">
                        <textarea id="expo-description" className={fieldClass("description", "min-h-28")} value={form.description} {...fieldAria("description")} onChange={set("description")} />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Category" labelFor="expo-category" required error={fieldErrors.category} errorId="expo-category-error">
                            <select id="expo-category" className={fieldClass("category")} value={form.category} {...fieldAria("category")} onChange={set("category")}>
                                {EXPO_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </Field>
                        <Field label="City" labelFor="expo-city" required error={fieldErrors.city} errorId="expo-city-error">
                            <input id="expo-city" className={fieldClass("city")} value={form.city} {...fieldAria("city")} onChange={set("city")} />
                        </Field>
                    </div>
                    <Field label="Venue" labelFor="expo-venue" required error={fieldErrors.venue} errorId="expo-venue-error">
                        <input id="expo-venue" className={fieldClass("venue")} value={form.venue} {...fieldAria("venue")} onChange={set("venue")} />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Start date" labelFor="expo-startDate" required error={fieldErrors.startDate} errorId="expo-startDate-error" className="min-w-0">
                            <input id="expo-startDate" className={fieldClass("startDate", "min-w-0")} type="datetime-local" value={form.startDate} {...fieldAria("startDate")} onChange={set("startDate")} />
                        </Field>
                        <Field label="End date" labelFor="expo-endDate" required error={fieldErrors.endDate} errorId="expo-endDate-error" className="min-w-0">
                            <input id="expo-endDate" className={fieldClass("endDate", "min-w-0")} type="datetime-local" value={form.endDate} {...fieldAria("endDate")} onChange={set("endDate")} />
                        </Field>
                        <Field label="Registration deadline" labelFor="expo-registrationDeadline" required error={fieldErrors.registrationDeadline} errorId="expo-registrationDeadline-error" className="min-w-0 sm:col-span-2">
                            <input id="expo-registrationDeadline" className={fieldClass("registrationDeadline", "min-w-0")} type="datetime-local" value={form.registrationDeadline} {...fieldAria("registrationDeadline")} onChange={set("registrationDeadline")} />
                        </Field>
                    </div>
                    <Field label="Banner image URL" labelFor="expo-bannerImage" error={fieldErrors.bannerImage} errorId="expo-bannerImage-error">
                        <input id="expo-bannerImage" className={fieldClass("bannerImage")} value={form.bannerImage} {...fieldAria("bannerImage")} onChange={set("bannerImage")} placeholder="https://..." />
                    </Field>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
                        <Button type="submit" disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : "Create expo"}</Button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(confirm)}
                onClose={() => { if (!saving) setConfirm(null); }}
                title={confirm ? confirmTitle[confirm.type] : ""}
                description={confirm ? `${confirmExpoTitle} · ${safeText(confirm.expo?.status, "Draft") || "Draft"}` : undefined}
                confirmLabel={confirm?.type === "publish" ? "Publish" : confirm?.type === "unpublish" ? "Unpublish" : "Delete"}
                confirmVariant={confirm?.type === "publish" ? "primary" : "danger"}
                icon={confirm?.type === "publish" ? CheckCircle2 : confirm?.type === "unpublish" ? Radio : Trash2}
                onConfirm={submitConfirm}
                busy={saving}
            >
                {confirm && (
                    <div className="space-y-3">
                        <p className="text-sm text-muted">
                            {confirm.type === "publish"
                                ? `Publish "${confirmExpoTitle}" so attendees and exhibitors can find it?`
                                : confirm.type === "unpublish"
                                  ? `Unpublish "${confirmExpoTitle}"? It will be hidden from the public directory.`
                                  : `Delete "${confirmExpoTitle}"? This action cannot be undone.`}
                        </p>
                        {(confirm.type === "unpublish" || confirm.type === "delete") && (
                            <WarningNote>
                                Existing registrations, applications and reservations attached to this expo may be affected.
                            </WarningNote>
                        )}
                    </div>
                )}
            </ConfirmDialog>
        </>
    );
};

export default OrganizerExposPanel;
