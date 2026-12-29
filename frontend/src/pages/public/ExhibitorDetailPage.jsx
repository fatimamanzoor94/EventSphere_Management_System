import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Building2, CalendarDays, Globe2, Mail, MapPin, MessageSquare, Phone } from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Loading from "../../components/Loading";
import { ErrorState, StatusBadge } from "../../components/Ui";
import { formatDate } from "../../utils/format";
import Button from "../../components/Button";

const ExhibitorDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const { user, isAuthenticated } = useAuth();
    const [messaging, setMessaging] = useState(false);

    const { data, loading, error, run } = useAsync(
        () => http.get(`/public/exhibitors/${id}`),
        [id]
    );

    if (loading) return <Loading fullPage label="Loading exhibitor…" />;

    if (error) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-16">
                <div className="card"><ErrorState message={error.message} onRetry={run} /></div>
            </div>
        );
    }

    const exhibitor = data.exhibitor;
    const participantId = exhibitor.user?._id;
    const isOwner = Boolean(
        participantId && String(participantId) === String(user?._id)
    );

    const loginToMessage = () => {
        navigate("/login", { state: { from: { pathname: `/exhibitors/${id}` } } });
    };

    const startMessage = async () => {
        if (!participantId) return;

        setMessaging(true);
        try {
            const response = await http.post("/messaging/conversations", {
                participantId,
                subject: `Enquiry about ${exhibitor.companyName}`
            });
            navigate("/dashboard/messages", {
                state: { openConversationId: String(response.conversation?._id || "") }
            });
        } catch (err) {
            toast.error(err.message);
        } finally {
            setMessaging(false);
        }
    };

    return (
        <div className="bg-app py-10">
            <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
                <Button as={Link} variant="bare" size="bare" className="mb-6 !text-sm text-slate-600 hover:text-steel-600" to="/exhibitors">
                    <ArrowLeft className="h-4 w-4" /> Back to directory
                </Button>

                <div className="card overflow-hidden">
                    <div className="h-32 bg-grad-primary" />
                    <div className="px-6 pb-7 sm:px-8">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                            <div className="flex items-end gap-4">
                                <span className="-mt-10 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-steel-100 text-steel-600 shadow-soft">
                                    {exhibitor.logo ? (
                                        <img src={exhibitor.logo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                                    ) : (
                                        <Building2 className="h-9 w-9" />
                                    )}
                                </span>
                                <div className="pb-1 pt-1">
                                    <h1 className="text-2xl font-extrabold text-heading">
                                        {exhibitor.companyName}
                                    </h1>
                                    <p className="text-sm font-medium text-steel-600">
                                        {exhibitor.industry || "Exhibitor"}
                                    </p>
                                </div>
                            </div>

                            {(!isAuthenticated || (!isOwner && participantId)) && (
                                <Button
                                    variant="primary"
                                    type="button"
                                    icon={MessageSquare}
                                    disabled={messaging}
                                    onClick={isAuthenticated ? startMessage : loginToMessage}
                                >
                                    {isAuthenticated
                                        ? messaging ? "Opening…" : "Message"
                                        : "Login to message"}
                                </Button>
                            )}
                        </div>

                        <p className="mt-6 leading-relaxed text-slate-600">{exhibitor.description}</p>

                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                            {exhibitor.website && (
                                <a
                                    href={exhibitor.website}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-2 text-sm text-steel-600 hover:underline"
                                >
                                    <Globe2 className="h-4 w-4" /> {exhibitor.website}
                                </a>
                            )}
                            {exhibitor.contactNumber && (
                                <p className="flex items-center gap-2 text-sm text-slate-600">
                                    <Phone className="h-4 w-4 text-muted" /> {exhibitor.contactNumber}
                                </p>
                            )}
                            {exhibitor.user?.fullName && (
                                <p className="flex items-center gap-2 text-sm text-slate-600">
                                    <Mail className="h-4 w-4 text-muted" /> {exhibitor.user.fullName}
                                </p>
                            )}
                            {exhibitor.address && (
                                <p className="flex items-center gap-2 text-sm text-slate-600">
                                    <MapPin className="h-4 w-4 text-muted" /> {exhibitor.address}
                                </p>
                            )}
                        </div>

                        {exhibitor.productsServices?.length > 0 && (
                            <div className="mt-7">
                                <h2 className="text-sm font-bold text-heading">Products & services</h2>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {exhibitor.productsServices.map((item) => (
                                        <span key={item} className="badge bg-steel-100 text-navy-700">
                                            {item}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="mt-8 grid gap-6 lg:grid-cols-2">
                    <section className="card p-6">
                        <h2 className="font-bold text-heading">Approved expos</h2>
                        {data.expos.length === 0 ? (
                            <p className="mt-3 text-sm text-slate-600">No published expos yet.</p>
                        ) : (
                            <div className="mt-4 space-y-3">
                                {data.expos.map((expo) => (
                                    <Link
                                        key={expo._id}
                                        to={`/expos/${expo._id}`}
                                        className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm hover:border-steel-200 hover:bg-steel-100"
                                    >
                                        <span>
                                            <span className="font-semibold text-slate-800">{expo.title}</span>
                                            <span className="mt-0.5 block text-xs text-slate-600">
                                                {expo.venue}, {expo.city}
                                            </span>
                                        </span>
                                        <span className="flex items-center gap-1.5 text-xs text-slate-600">
                                            <CalendarDays className="h-3.5 w-3.5" />
                                            {formatDate(expo.startDate)}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </section>

                    <section className="card p-6">
                        <h2 className="font-bold text-heading">Booths</h2>
                        {data.booths.length === 0 ? (
                            <p className="mt-3 text-sm text-slate-600">No booth assigned yet.</p>
                        ) : (
                            <div className="mt-4 space-y-3">
                                {data.booths.map((booth) => (
                                    <div key={booth._id} className="rounded-xl border border-slate-100 p-3">
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-sm font-semibold text-slate-800">
                                                {booth.boothName || booth.boothNumber}
                                            </span>
                                            <StatusBadge value={booth.status} />
                                        </div>
                                        <p className="mt-1 text-xs text-slate-600">
                                            {booth.hall?.hallName} · Row {booth.location?.row || "—"}, Column{" "}
                                            {booth.location?.column || "—"}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
};

export default ExhibitorDetailPage;
