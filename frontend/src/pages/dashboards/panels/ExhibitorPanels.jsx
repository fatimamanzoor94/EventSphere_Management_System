import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import {
    Building2,
    CheckCircle2,
    ExternalLink,
    MapPin,
    Plus,
    Store,
    Upload
} from "lucide-react";

import { api, http } from "../../../api/client";
import { useAsync } from "../../../hooks/useAsync";
import { useExpoLiveUpdates } from "../../../hooks/useExpoLiveUpdates";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";
import Loading from "../../../components/Loading";
import { EmptyState, ErrorState, Field, Modal, StatusBadge } from "../../../components/Ui";
import { formatCurrency, formatDate } from "../../../utils/format";
import { PanelIntro, ResponsiveTable } from "./shared";
import Button from "../../../components/Button";

const emptyProfile = {
    companyName: "", description: "", industry: "", website: "", contactNumber: "",
    address: "", productsServices: "", keywords: "", documents: ""
};

export const ExhibitorProfilePanel = () => {
    const toast = useToast();
    const { data, loading, error, run } = useAsync(() => http.get("/exhibitors/profile"), []);
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState(emptyProfile);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        if (!data?.profile) return;
        const profile = data.profile;
        setForm({
            companyName: profile.companyName || "",
            description: profile.description || "",
            industry: profile.industry || "",
            website: profile.website || "",
            contactNumber: profile.contactNumber || "",
            address: profile.address || "",
            productsServices: (profile.productsServices || []).join(", "),
            keywords: (profile.keywords || []).join(", "),
            documents: (profile.documents || []).join(", ")
        });
    }, [data]);

    const save = async (event) => {
        event.preventDefault();
        const payload = {
            ...form,
            productsServices: form.productsServices.split(",").map((s) => s.trim()).filter(Boolean),
            keywords: form.keywords.split(",").map((s) => s.trim()).filter(Boolean),
            documents: form.documents ? form.documents.split(",").map((s) => s.trim()).filter(Boolean) : []
        };

        try {
            if (data?.profile) {
                await http.put("/exhibitors/profile", payload);
                toast.success("Profile updated.");
            } else {
                await http.post("/exhibitors/profile", payload);
                toast.success("Profile created.");
            }
            setEditing(false);
            run();
        } catch (err) { toast.error(err.message); }
    };

    const uploadLogo = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", file);
            const response = await axios.post(`${api.defaults.baseURL}/uploads/image`, formData, { withCredentials: true });
            await http.put("/exhibitors/profile", { logo: response.data.url });
            toast.success("Logo uploaded.");
            run();
        } catch (err) {
            toast.error(err?.response?.data?.message || err.message);
        } finally {
            setUploading(false);
        }
    };

    if (loading) return <Loading label="Loading your company profile..." />;
    if (error && error.status !== 404) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    const profile = data?.profile;

    return (
        <>
            <PanelIntro
                title="Company profile"
                description="This information is shown in the public exhibitor directory."
                action={<Button variant="primary" onClick={() => setEditing(true)}>{profile ? "Edit profile" : "Create profile"}</Button>}
            />

            {!profile ? (
                <div className="card"><EmptyState title="No company profile yet" description="Create one to apply for expos and appear in the directory." icon={Building2} action={<Button variant="primary" onClick={() => setEditing(true)}>Create profile</Button>} /></div>
            ) : (
                <div className="grid gap-5 lg:grid-cols-3">
                    <div className="card p-6 lg:col-span-2">
                        <div className="flex items-start gap-4">
                            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-steel-100 text-steel-600">
                                {profile.logo ? <img src={profile.logo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <Building2 className="h-8 w-8" />}
                            </span>
                            <div>
                                <h3 className="text-lg font-bold text-heading">{profile.companyName}</h3>
                                <p className="text-sm text-steel-600">{profile.industry || "General"}</p>
                                <Button as="label" variant="secondary" size="sm" className="mt-3 cursor-pointer" icon={Upload}>{uploading ? "Uploading..." : "Change logo"}
                                    <input type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={uploadLogo} />
                                </Button>
                            </div>
                        </div>
                        <p className="mt-6 leading-relaxed text-slate-600">{profile.description}</p>
                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                            {[
                                ["Website", profile.website],
                                ["Phone", profile.contactNumber],
                                ["Address", profile.address]
                            ].map(([label, value]) => (
                                <div key={label} className="rounded-xl bg-app p-3">
                                    <p className="text-xs text-slate-500">{label}</p>
                                    <p className="text-sm font-semibold text-slate-800">{value || "—"}</p>
                                </div>
                            ))}
                        </div>
                        {profile.productsServices?.length > 0 && (
                            <div className="mt-6">
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Products & services</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {profile.productsServices.map((item) => <span key={item} className="badge bg-steel-100 text-navy-700">{item}</span>)}
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="card p-6">
                        <h3 className="font-bold text-heading">Public visibility</h3>
                        <p className="mt-2 text-sm text-slate-500">Your profile appears after an application to a published expo is approved.</p>
                        <Button as={Link} variant="secondary" fullWidth className="mt-5" to="/exhibitors" icon={ExternalLink}>View directory</Button>
                    </div>
                </div>
            )}

            <Modal open={editing} onClose={() => setEditing(false)} title={profile ? "Edit company profile" : "Create company profile"} size="lg">
                <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
                    <Field label="Company name" required className="sm:col-span-2"><input className="input" required value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} /></Field>
                    <Field label="Industry" required><input className="input" required value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} /></Field>
                    <Field label="Website"><input className="input" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></Field>
                    <Field label="Contact number"><input className="input" value={form.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} /></Field>
                    <Field label="Address"><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
                    <Field label="Description" required className="sm:col-span-2"><textarea className="input min-h-24" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
                    <Field label="Products & services" hint="Comma separated" className="sm:col-span-2"><input className="input" value={form.productsServices} onChange={(e) => setForm({ ...form, productsServices: e.target.value })} /></Field>
                    <Field label="Keywords" hint="Comma separated" className="sm:col-span-2"><input className="input" value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} /></Field>
                    <Button variant="primary" className="sm:col-span-2" type="submit" icon={CheckCircle2}>Save profile</Button>
                </form>
            </Modal>
        </>
    );
};

export const ExhibitorApplicationsPanel = () => {
    const toast = useToast();
    const { data, loading, error, run } = useAsync(() => http.get("/exhibitors/my-applications"), []);
    const { data: exposData } = useAsync(() => http.get("/public/expos/upcoming?limit=20"), []);
    const [applyExpo, setApplyExpo] = useState("");
    const [message, setMessage] = useState("");

    const submit = async (event) => {
        event.preventDefault();
        if (!applyExpo) return;
        try {
            await http.post(`/exhibitors/apply/${applyExpo}`, { boothRequirements: message, message });
            toast.success("Application submitted.");
            setApplyExpo("");
            setMessage("");
            run();
        } catch (err) { toast.error(err.message); }
    };

    if (loading) return <Loading />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    return (
        <>
            <PanelIntro title="My applications" description="Apply to published expos and track approval status." />
            <form onSubmit={submit} className="card mb-5 grid gap-4 p-5 sm:grid-cols-3">
                <Field label="Expo">
                    <select className="input" value={applyExpo} onChange={(e) => setApplyExpo(e.target.value)}>
                        <option value="">Select an upcoming expo...</option>
                        {(exposData?.expos || []).map((expo) => <option key={expo._id} value={expo._id}>{expo.title}</option>)}
                    </select>
                </Field>
                <Field label="Booth requirements" className="sm:col-span-2"><input className="input" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Power, WiFi, corner booth..." /></Field>
                <Button variant="primary" className="sm:col-span-3" type="submit" disabled={!applyExpo} icon={Plus}>Apply</Button>
            </form>

            {data.applications.length === 0 ? <div className="card"><EmptyState title="No applications yet" icon={Building2} /></div> : (
                <div className="card overflow-hidden">
                    <ResponsiveTable headers={["Expo", "Requirements", "Status", "Organizer response", "Applied"]}>
                        {data.applications.map((item) => (
                            <tr key={item._id}>
                                <td className="px-4 py-3 font-semibold text-slate-800">{item.expo?.title || "Expo"}</td>
                                <td className="px-4 py-3 text-slate-500">{item.boothRequirements || "—"}</td>
                                <td className="px-4 py-3"><StatusBadge value={item.status} /></td>
                                <td className="px-4 py-3 text-slate-500">{item.organizerResponse || "—"}</td>
                                <td className="px-4 py-3 text-xs text-slate-500">{formatDate(item.createdAt)}</td>
                            </tr>
                        ))}
                    </ResponsiveTable>
                </div>
            )}
        </>
    );
};

export const ExhibitorReservationsPanel = () => {
    const toast = useToast();
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const [expoId, setExpoId] = useState(searchParams.get("expo") || "");
    const { data, loading, error, run } = useAsync(() => http.get("/booth-reservations/my"), [expoId]);
    const { data: exposData } = useAsync(() => http.get("/public/expos/upcoming?limit=20"), []);
    const [booths, setBooths] = useState([]);
    const [halls, setHalls] = useState([]);
    const [message, setMessage] = useState("");
    const [requestingBoothId, setRequestingBoothId] = useState("");

    const idOf = (value) => String(value?._id || value || "");
    const statusOf = (value) => String(value || "").toLowerCase();

    const selectExpo = (nextId) => {
        setExpoId(nextId);
        setSearchParams((previous) => {
            const params = new URLSearchParams(previous);
            params.set("tab", "reservations");
            if (nextId) params.set("expo", nextId);
            else params.delete("expo");
            return params;
        }, { replace: true });
    };

    const loadMap = async () => {
        if (!expoId) {
            setBooths([]);
            setHalls([]);
            return;
        }
        const response = await http.get(`/public/expos/${expoId}/map`);
        setBooths(response.booths || []);
        setHalls(response.halls || []);
    };

    useEffect(() => {
        loadMap().catch(() => { setBooths([]); setHalls([]); });
    }, [expoId]);

    const refreshAll = () => Promise.all([
        run().catch(() => {}),
        loadMap().catch(() => {})
    ]);

    useExpoLiveUpdates(expoId, {
        onBoothChanged: () => {
            refreshAll();
        }
    });

    const reserve = async (boothId) => {
        if (requestingBoothId) return;
        setRequestingBoothId(boothId);
        try {
            await http.post(`/booth-reservations/booth/${boothId}`, { message });
            toast.success("Booth request submitted.");
            await refreshAll();
        } catch (err) { toast.error(err.message); }
        finally { setRequestingBoothId(""); }
    };

    const cancel = async (id) => {
        try {
            await http.patch(`/booth-reservations/${id}/cancel`);
            toast.success("Reservation cancelled.");
            await refreshAll();
        } catch (err) { toast.error(err.message); }
    };

    const getBoothUi = (booth) => {
        const active = (data?.reservations || []).find((item) =>
            idOf(item.expo) === idOf(expoId) &&
            idOf(item.booth) === idOf(booth._id) &&
            ["pending", "approved"].includes(statusOf(item.status))
        );

        if (statusOf(active?.status) === "pending") {
            return { badge: "Pending", label: "Requested", action: "Request pending" };
        }
        if (statusOf(active?.status) === "approved") {
            return { badge: "Approved", label: "Reserved", action: "Reserved" };
        }

        const assignedId = idOf(booth.assignedExhibitor);
        if (assignedId && assignedId !== idOf(user?._id)) {
            return { badge: "Unavailable", label: null, action: "Unavailable" };
        }

        if (statusOf(booth.status) !== "available") {
            return { badge: booth.status || "Unavailable", label: null, action: "Unavailable" };
        }

        return { badge: "Available", label: null, action: "Request booth" };
    };

    if (loading && !data) return <Loading />;
    if (error && !data) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    const reservations = data?.reservations || [];

    return (
        <>
            <PanelIntro title="Booth reservations" description="Request a booth and track organizer decisions." />
            <div className="card mb-5 grid gap-4 p-5 sm:grid-cols-3">
                <Field label="Select expo">
                    <select className="input" value={expoId} onChange={(e) => selectExpo(e.target.value)}>
                        <option value="">Choose an expo...</option>
                        {(exposData?.expos || []).map((expo) => <option key={expo._id} value={expo._id}>{expo.title}</option>)}
                    </select>
                </Field>
                <Field label="Message to organizer" className="sm:col-span-2"><input className="input" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Optional note" /></Field>
            </div>

            {expoId && (
                <div className="card mb-5 p-5">
                    <h3 className="font-bold text-heading">Available booths</h3>
                    {booths.length === 0 ? <p className="mt-3 text-sm text-slate-500">No booths published for this expo yet.</p> : (
                        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {booths.map((booth) => {
                                const ui = getBoothUi(booth);
                                const isRequestable = ui.action === "Request booth";
                                return (
                                    <div key={booth._id} className="rounded-xl border border-line p-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="font-bold text-slate-800">{booth.boothNumber}</p>
                                            <StatusBadge value={ui.badge} label={ui.label} />
                                        </div>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {halls.find((hall) => hall._id === booth.hall)?.hallName || booth.hall?.hallName || "Hall"} · {formatCurrency(booth.price)}
                                        </p>
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            fullWidth
                                            className="mt-3"
                                            disabled={!isRequestable || Boolean(requestingBoothId)}
                                            loading={requestingBoothId === idOf(booth._id)}
                                            onClick={() => reserve(booth._id)}
                                            icon={MapPin}
                                        >
                                            {requestingBoothId === idOf(booth._id) ? "Requesting..." : ui.action}
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {reservations.length === 0 ? <div className="card"><EmptyState title="No reservations yet" icon={Store} /></div> : (
                <div className="card overflow-hidden">
                    <ResponsiveTable headers={["Booth", "Expo", "Status", "Requested", "Action"]}>
                        {reservations.map((item) => (
                            <tr key={item._id}>
                                <td className="px-4 py-3 font-semibold text-slate-800">{item.booth?.boothNumber || "Booth"}</td>
                                <td className="px-4 py-3 text-slate-500">{item.expo?.title || "—"}</td>
                                <td className="px-4 py-3"><StatusBadge value={item.status} /></td>
                                <td className="px-4 py-3 text-xs text-slate-500">{formatDate(item.createdAt)}</td>
                                <td className="px-4 py-3">
                                    {statusOf(item.status) === "pending" && <Button variant="secondary" size="sm" onClick={() => cancel(item._id)}>Cancel</Button>}
                                </td>
                            </tr>
                        ))}
                    </ResponsiveTable>
                </div>
            )}
        </>
    );
};

export const ExhibitorDirectoryPanel = () => {
    const { data, loading, error, run } = useAsync(() => http.get("/public/exhibitors?limit=20"), []);

    if (loading) return <Loading />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    return (
        <>
            <PanelIntro title="Exhibitor directory" description="See other approved exhibitors and their assigned booths." action={<Button as={Link} variant="secondary" to="/exhibitors" icon={ExternalLink}>Open full directory</Button>} />
            {data.exhibitors.length === 0 ? <div className="card"><EmptyState title="No exhibitors in the directory yet" /></div> : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {data.exhibitors.map((item) => (
                        <Link key={item._id} to={`/exhibitors/${item._id}`} className="card p-5 transition hover:shadow-card">
                            <h3 className="font-bold text-heading">{item.companyName}</h3>
                            <p className="mt-1 text-xs text-steel-600">{item.industry}</p>
                            <p className="mt-2 line-clamp-2 text-sm text-slate-500">{item.description}</p>
                            {item.booth && <p className="mt-3 text-xs font-semibold text-royal">Booth {item.booth.boothNumber}</p>}
                        </Link>
                    ))}
                </div>
            )}
        </>
    );
};


