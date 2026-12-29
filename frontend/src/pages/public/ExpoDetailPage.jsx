import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Building2,
    CalendarDays,
    CheckCircle2,
    Clock3,
    MapPin,
    MessageSquare,
    Presentation,
    TicketCheck,
    Users
} from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import { useExpoLiveUpdates } from "../../hooks/useExpoLiveUpdates";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Loading from "../../components/Loading";
import FloorPlanCanvas from "../../components/FloorPlanCanvas";
import { EmptyState, ErrorState, Modal, StatusBadge } from "../../components/Ui";
import { formatCurrency, formatDate, formatDateTime, formatTime, truncate } from "../../utils/format";
import Button from "../../components/Button";

const ExpoDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const { user, isAuthenticated, role, loading: authLoading } = useAuth();
    const [selectedBooth, setSelectedBooth] = useState(null);
    const [registering, setRegistering] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [registered, setRegistered] = useState(false);
    const [messagingBooth, setMessagingBooth] = useState(false);

    const { data, loading, error, run } = useAsync(
        () => http.get(`/public/expos/${id}`),
        [id]
    );

    const { data: sessionsData, run: reloadSessions } = useAsync(
        () => http.get(`/sessions/expo/${id}`),
        [id]
    );

    const { data: speakersData } = useAsync(
        () => http.get(`/speakers/expo/${id}`),
        [id]
    );

    const { data: mapData, run: reloadMap } = useAsync(
        () => http.get(`/public/expos/${id}/map`),
        [id]
    );

    const { data: myRegistrationsData } = useAsync(
        () => (isAuthenticated && !authLoading && role === "Attendee"
            ? http.get("/expo-registrations/my-registrations")
            : Promise.resolve({ registrations: [] })),
        [id, isAuthenticated, authLoading, role]
    );

    useEffect(() => {
        setRegistered((myRegistrationsData?.registrations || []).some((item) =>
            String(item.expo?._id || item.expo || "") === String(id)
        ));
    }, [myRegistrationsData, id]);

    useExpoLiveUpdates(id, {
        onSessionChanged: () => reloadSessions(),
        onBoothChanged: () => reloadMap(),
        onFloorPlanChanged: () => reloadMap()
    });

    useEffect(() => {
        document.title = data?.expo ? `${data.expo.title} — EventSphere` : "Expo — EventSphere";
        return () => {
            document.title = "EventSphere: Expos, Exhibitors & Events";
        };
    }, [data?.expo?.title]);

    if (loading) return <Loading fullPage label="Loading expo details…" />;

    if (error) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-16">
                <div className="card">
                    <ErrorState message={error.message} onRetry={run} />
                </div>
            </div>
        );
    }

    const expo = data.expo;
    const summary = data.summary;
    const sessions = sessionsData?.sessions || [];
    const speakers = speakersData?.speakers || [];
    const booths = mapData?.booths || [];
    const halls = mapData?.halls || [];
    const resolveHallName = (hall) => {
        if (!hall) return "—";
        if (typeof hall === "object") return hall.hallName || hall.name || "—";
        return halls.find((item) => (item._id || item.id) === hall)?.hallName
            || halls.find((item) => item.hallName === hall)?.hallName
            || "—";
    };

    const trackBoothView = (booth) => {
        if (!booth?._id) return;
        http.post(`/public/booths/${booth._id}/view`).catch(() => {});
    };

    const boothExhibitorId = (booth) =>
        booth?.assignedExhibitor?._id ||
        (typeof booth?.assignedExhibitor === "string" ? booth.assignedExhibitor : null);
    const selectedBoothOwnerId = boothExhibitorId(selectedBooth);
    const canMessageBooth = Boolean(
        selectedBoothOwnerId &&
        (!isAuthenticated || String(selectedBoothOwnerId) !== String(user?._id))
    );
    const canRegister = !authLoading && (!isAuthenticated || role === "Attendee");

    const messageBoothExhibitor = async () => {
        const participantId = boothExhibitorId(selectedBooth);
        if (!participantId) return;

        if (!isAuthenticated) {
            navigate("/login", { state: { from: { pathname: `/expos/${id}` } } });
            return;
        }

        setMessagingBooth(true);
        try {
            const response = await http.post("/messaging/conversations", {
                participantId,
                subject: `Booth ${selectedBooth.boothNumber} enquiry`
            });
            navigate("/dashboard/messages", {
                state: { openConversationId: String(response.conversation?._id || "") }
            });
        } catch (err) {
            toast.error(err.message);
        } finally {
            setMessagingBooth(false);
        }
    };

    const handleRegister = () => {
        if (!isAuthenticated) {
            navigate("/login", { state: { from: { pathname: `/expos/${id}` } } });
            return;
        }

        if (role !== "Attendee" || registered) return;
        setConfirmOpen(true);
    };

    const closeConfirm = () => {
        if (registering) return;
        setConfirmOpen(false);
    };

    const confirmRegister = async () => {
        if (registering) return;
        setRegistering(true);
        try {
            await http.post(`/expo-registrations/${id}/register`);
            setRegistered(true);
            setConfirmOpen(false);
            toast.success(`You're registered for ${expo.title}. View details in your dashboard.`);
        } catch (err) {
            toast.error(err.message);
        } finally {
            setRegistering(false);
        }
    };

    return (
        <div className="bg-app">
            <div
                className="relative bg-midnight bg-cover bg-center text-white"
                style={{
                    backgroundImage: expo.bannerImage
                        ? `linear-gradient(90deg,rgba(21,19,45,0.92),rgba(48,36,92,0.62)),url(${expo.bannerImage})`
                        : "var(--grad-brand)"
                }}
            >
                <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
                    <Button as={Link} variant="bare" size="bare" className="mb-6 !text-sm text-slate-300 hover:text-white" to="/expos">
                        <ArrowLeft className="h-4 w-4" /> All expos
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge value={expo.status} />
                        <span className="badge bg-white/15 text-white">{expo.category}</span>
                        {expo.featured && (
                            <span className="badge bg-warning text-midnight">Featured</span>
                        )}
                    </div>
                    <h1 className="mt-4 max-w-3xl text-3xl font-extrabold text-white sm:text-4xl lg:text-5xl">
                        {expo.title}
                    </h1>
                    <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-200">
                        {expo.description}
                    </p>
                    <div className="mt-7 flex flex-wrap gap-x-8 gap-y-3 text-sm text-slate-200">
                        <span className="flex items-center gap-2">
                            <CalendarDays className="h-4 w-4 text-steel-300" />
                            {formatDate(expo.startDate)} — {formatDate(expo.endDate)}
                        </span>
                        <span className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-steel-300" />
                            {expo.venue}, {expo.city}
                        </span>
                        <span className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-steel-300" />
                            {expo.organizer?.fullName || "EventSphere"}
                        </span>
                    </div>
                    <div className="mt-8 flex flex-wrap gap-3">
                        {canRegister && (registered ? (
                            <Button variant="light" className="bg-white text-navy-700" type="button" disabled icon={CheckCircle2}>
                                Registered
                            </Button>
                        ) : (
                            <Button variant="light" className="bg-white text-navy-700 hover:bg-steel-100" type="button" onClick={handleRegister} disabled={registering} icon={TicketCheck}>
                                {registering ? "Registering…" : "Register for this expo"}
                            </Button>
                        ))}
                        <Button as="a" variant="ghost" className="border border-white/30 bg-white/10 text-white hover:bg-white/20" href="#floor-plan">
                            View floor plan
                        </Button>
                    </div>
                </div>
            </div>

            <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                        { label: "Halls", value: summary.halls, icon: Building2 },
                        { label: "Booths", value: summary.booths, icon: MapPin },
                        { label: "Speakers", value: summary.speakers, icon: Presentation },
                        { label: "Sessions", value: summary.sessions, icon: Clock3 }
                    ].map((item) => {
                        const Icon = item.icon;
                        return (
                            <div key={item.label} className="card flex items-center gap-4 p-5">
                                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-steel-100 text-steel-600">
                                    <Icon className="h-5 w-5" />
                                </span>
                                <div>
                                    <p className="text-2xl font-bold text-heading">{item.value}</p>
                                    <p className="text-sm text-slate-600">{item.label}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div id="floor-plan" className="mt-10 scroll-mt-20">
                    <div className="mb-5">
                        <h2 className="section-title">Interactive floor plan</h2>
                        <p className="mt-2 text-slate-600">
                            Click any booth to see its details. Colors show availability.
                        </p>
                    </div>
                    <FloorPlanCanvas
                        floorPlan={mapData?.floorPlan}
                        halls={halls}
                        booths={booths}
                        onBoothClick={setSelectedBooth}
                        onBoothOpen={trackBoothView}
                    />
                </div>

                <div className="mt-12 grid gap-8 lg:grid-cols-2">
                    <section>
                        <h2 className="section-title">Sessions</h2>
                        {sessions.length === 0 ? (
                            <div className="card mt-5">
                                <EmptyState title="No sessions scheduled yet" />
                            </div>
                        ) : (
                            <div className="mt-5 space-y-3">
                                {sessions.map((session) => (
                                    <div key={session._id} className="card p-5">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <h3 className="font-bold text-heading">
                                                    {session.title}
                                                </h3>
                                                <p className="mt-1 text-sm text-slate-600">
                                                    {truncate(session.description, 140)}
                                                </p>
                                            </div>
                                            <StatusBadge value={session.status} />
                                        </div>
                                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
                                            <span className="flex items-center gap-1.5">
                                                <Clock3 className="h-3.5 w-3.5" />
                                                {formatDateTime(session.startTime)} – {formatTime(session.endTime)}
                                            </span>
                                            <span className="flex items-center gap-1.5">
                                                <MapPin className="h-3.5 w-3.5" />
                                                {session.location}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <section>
                        <h2 className="section-title">Speakers</h2>
                        {speakers.length === 0 ? (
                            <div className="card mt-5">
                                <EmptyState title="Speaker lineup coming soon" />
                            </div>
                        ) : (
                            <div className="mt-5 grid gap-3 sm:grid-cols-2">
                                {speakers.map((speaker) => (
                                    <div key={speaker._id} className="card p-5">
                                        <h3 className="font-bold text-heading">
                                            {speaker.fullName}
                                        </h3>
                                        <p className="mt-1 text-sm text-steel-600">
                                            {speaker.designation}
                                            {speaker.organization && ` · ${speaker.organization}`}
                                        </p>
                                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                                            {truncate(speaker.bio, 130)}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </div>

            <Modal
                open={confirmOpen}
                onClose={closeConfirm}
                title="Confirm registration"
                description={expo.title}
                size="sm"
                busy={registering}
                footer={
                    <Button
                        variant="primary"
                        loading={registering}
                        disabled={registering}
                        onClick={confirmRegister}
                    >
                        Confirm registration
                    </Button>
                }
            >
                <div className="space-y-4 text-sm text-slate-600">
                    <p>
                        You are about to register for <span className="font-semibold text-heading">{expo.title}</span>.
                    </p>
                    <div className="grid gap-2 rounded-xl bg-app p-4">
                        <span className="flex items-center gap-2">
                            <CalendarDays className="h-4 w-4 text-steel-600" />
                            {formatDate(expo.startDate)} — {formatDate(expo.endDate)}
                        </span>
                        <span className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-steel-600" />
                            {expo.venue}, {expo.city}
                        </span>
                    </div>
                    <p className="text-xs">
                        You can view and manage your registration from your attendee dashboard.
                    </p>
                </div>
            </Modal>

            <Modal
                open={Boolean(selectedBooth)}
                onClose={() => setSelectedBooth(null)}
                title={selectedBooth?.boothName || selectedBooth?.boothNumber || "Booth details"}
                description="Booth information from the live floor plan."
            >
                {selectedBooth && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <StatusBadge value={selectedBooth.status} />
                            <span className="text-sm font-semibold text-slate-700">
                                Booth {selectedBooth.boothNumber}
                            </span>
                        </div>
                        <p className="text-sm text-slate-600">{selectedBooth.description || "No description provided."}</p>
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            <div className="rounded-xl bg-app p-3">
                                <dt className="text-xs text-slate-600">Hall</dt>
                                <dd className="font-semibold text-slate-800">
                                    {resolveHallName(selectedBooth.hall)}
                                </dd>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <dt className="text-xs text-slate-600">Location</dt>
                                <dd className="font-semibold text-slate-800">
                                    Row {selectedBooth.location?.row || "—"}, Column{" "}
                                    {selectedBooth.location?.column || "—"}
                                </dd>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <dt className="text-xs text-slate-600">Size</dt>
                                <dd className="font-semibold text-slate-800">
                                    {selectedBooth.size?.width || "—"} × {selectedBooth.size?.length || "—"} m
                                </dd>
                            </div>
                            <div className="rounded-xl bg-app p-3">
                                <dt className="text-xs text-slate-600">Price</dt>
                                <dd className="font-semibold text-slate-800">
                                    {formatCurrency(selectedBooth.price)}
                                </dd>
                            </div>
                        </dl>
                        {selectedBooth.facilities?.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {selectedBooth.facilities.map((facility) => (
                                    <span key={facility} className="badge bg-slate-100 text-slate-600">
                                        {facility}
                                    </span>
                                ))}
                            </div>
                        )}
                        {role === "Exhibitor" && selectedBooth.status === "Available" && (
                            <Button as={Link} variant="primary" fullWidth to="/dashboard?tab=reservations" onClick={() => setSelectedBooth(null)}>
                                Request this booth in your dashboard
                            </Button>
                        )}
                        {canMessageBooth && (
                            <Button
                                variant="secondary"
                                fullWidth
                                type="button"
                                icon={MessageSquare}
                                disabled={messagingBooth}
                                onClick={isAuthenticated ? messageBoothExhibitor : () => navigate("/login", { state: { from: { pathname: `/expos/${id}` } } })}
                            >
                                {isAuthenticated
                                    ? messagingBooth ? "Opening…" : "Message exhibitor"
                                    : "Login to message"}
                            </Button>
                        )}
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default ExpoDetailPage;
