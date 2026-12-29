import { Suspense, lazy, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ArrowRight,
    Bookmark,
    Building2,
    CalendarCheck2,
    CalendarDays,
    ClipboardList,
    Clock3,
    LayoutDashboard,
    MapPin,
    MessageSquare,
    Store,
    TicketCheck,
    Users
} from "lucide-react";

import { http } from "../../../api/client";
import { useAsync } from "../../../hooks/useAsync";
import { useAuth } from "../../../context/AuthContext";
import Loading from "../../../components/Loading";
import {
    ActivityItem,
    ChartCard,
    EmptyState,
    ErrorState,
    StatCard,
    StatusBadge
} from "../../../components/Ui";
import { PanelIntro, friendlyError } from "./shared";
import { formatCurrency, formatDateTime } from "../../../utils/format";
import Button from "../../../components/Button";

const DonutPanel = lazy(() => import("./charts").then((m) => ({ default: m.DonutPanel })));
const BarPanel = lazy(() => import("./charts").then((m) => ({ default: m.BarPanel })));

const statConfig = {
    Admin: (a, nav) => [
        {
            label: "Total users",
            value: a.usersByRole?.reduce((sum, item) => sum + item.count, 0) || 0,
            icon: Users,
            accent: "brand",
            onClick: () => nav("/dashboard?tab=users")
        },
        { label: "Expos", value: a.exposByStatus?.reduce((sum, item) => sum + item.count, 0) || 0, icon: CalendarDays, accent: "steel", onClick: () => nav("/dashboard?tab=expos") },
        { label: "Booths", value: a.totalBooths, icon: Store, accent: "amber", onClick: () => nav("/dashboard?tab=expos") },
        { label: "Approved booths", value: a.approvedBooths, icon: TicketCheck, accent: "green", onClick: () => nav("/dashboard?tab=expos") },
        { label: "Total reviews", value: a.totalReviews, icon: MessageSquare, accent: "brand", onClick: () => nav("/dashboard?tab=feedback") },
        { label: "Booth revenue", value: formatCurrency(a.boothRevenue), icon: Building2, accent: "green", onClick: () => nav("/dashboard?tab=reports") }
    ],
    Organizer: (a, nav) => [
        { label: "My expos", value: a.totalExpos, icon: CalendarDays, accent: "brand", onClick: () => nav("/dashboard?tab=expos") },
        { label: "Published", value: a.publishedExpos, icon: TicketCheck, accent: "green", onClick: () => nav("/dashboard?tab=expos") },
        { label: "Booths", value: a.totalBooths, icon: Store, accent: "amber", onClick: () => nav("/dashboard?tab=venue") },
        { label: "Available booths", value: a.availableBooths, icon: MapPin, accent: "green", onClick: () => nav("/dashboard?tab=venue") },
        { label: "Applications", value: a.totalApplications, icon: ClipboardList, accent: "steel", onClick: () => nav("/dashboard?tab=applications") },
        { label: "Occupancy", value: `${a.boothOccupancyRate || 0}%`, icon: LayoutDashboard, accent: "brand", onClick: () => nav("/dashboard?tab=venue") }
    ],
    Exhibitor: (a, nav) => [
        { label: "Applications", value: Object.values(a.applications || {}).reduce((s, v) => s + v, 0), icon: ClipboardList, onClick: () => nav("/dashboard?tab=applications") },
        { label: "Approved", value: a.applications?.Approved || 0, icon: TicketCheck, accent: "green", onClick: () => nav("/dashboard?tab=applications") },
        { label: "Booth reservations", value: Object.values(a.reservations || {}).reduce((s, v) => s + v, 0), icon: Store, accent: "amber", onClick: () => nav("/dashboard?tab=reservations") },
        { label: "Assigned booths", value: a.assignedBooths, icon: MapPin, accent: "steel", onClick: () => nav("/dashboard?tab=reservations") },
        { label: "Profile completeness", value: `${a.profileCompleteness || 0}%`, icon: LayoutDashboard, onClick: () => nav("/dashboard?tab=profile") },
        { label: "Messages sent", value: a.messagesSent, icon: MessageSquare, accent: "green" }
    ],
    Attendee: (a, nav) => [
        { label: "Expo registrations", value: a.expoRegistrations, icon: CalendarCheck2, onClick: () => nav("/dashboard?tab=registrations") },
        { label: "Session registrations", value: a.sessionRegistrations, icon: TicketCheck, accent: "green", onClick: () => nav("/dashboard?tab=registrations") },
        { label: "Bookmarks", value: a.bookmarks, icon: Bookmark, accent: "amber", onClick: () => nav("/dashboard?tab=bookmarks") },
        { label: "Sessions attended", value: a.attendedSessions, icon: Clock3, accent: "steel", onClick: () => nav("/dashboard?tab=registrations") }
    ]
};

const OverviewPanel = () => {
    const { role } = useAuth();
    const navigate = useNavigate();
    const { data, loading, error, run } = useAsync(() => http.get("/analytics/my"), [role]);

    useEffect(() => {
        const handler = () => run().catch(() => {});
        window.addEventListener("eventsphere:attendee-data-changed", handler);
        return () => window.removeEventListener("eventsphere:attendee-data-changed", handler);
    }, [run]);

    if (loading) return <Loading label="Calculating analytics from live data..." />;
    if (error) return <div className="card"><ErrorState message={friendlyError(error, "We could not load your overview.")} onRetry={run} /></div>;

    const analytics = data.analytics || {};
    const stats = (statConfig[role] ? statConfig[role](analytics, navigate) : []);

    return (
        <div className="space-y-6">
            <PanelIntro title="Overview" description={`${role} workspace at a glance`} />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {stats.map((stat) => (
                    <StatCard key={stat.label} {...stat} />
                ))}
            </div>

            {role === "Admin" && (
                <div className="chart-grid">
                    <ChartCard title="Users by role" action={<Link className="text-[13px] font-medium text-steel-600 hover:underline" to="/dashboard?tab=users">Manage users</Link>}>
                        <DonutPanel data={analytics.usersByRole} totalLabel="Users" />
                    </ChartCard>
                    <ChartCard title="Monthly registrations" action={<Link className="text-[13px] font-medium text-steel-600 hover:underline" to="/dashboard?tab=reports">View reports</Link>}>
                        <BarPanel data={analytics.registrationsByMonth} title="Registrations" />
                    </ChartCard>
                    <ChartCard title="Top expos" action={<Link className="text-[13px] font-medium text-steel-600 hover:underline" to="/dashboard?tab=expos">Manage expos</Link>}>
                        <BarPanel data={analytics.topExpos} title="Registrations" />
                    </ChartCard>
                    <ChartCard title="Expos by status" action={<Link className="text-[13px] font-medium text-steel-600 hover:underline" to="/dashboard?tab=expos">Manage expos</Link>}>
                        <DonutPanel data={analytics.exposByStatus} totalLabel="Expos" />
                    </ChartCard>
                    <ChartCard title="Booth traffic" action={<Link className="text-[13px] font-medium text-steel-600 hover:underline" to="/dashboard?tab=reports">View reports</Link>}>
                        <BarPanel data={analytics.boothTraffic?.topBooths} title="Views" />
                    </ChartCard>
                </div>
            )}

            {role === "Organizer" && (
                <div className="chart-grid">
                    <ChartCard title="Popular sessions">
                        <BarPanel data={analytics.popularSessions} title="Registrations" />
                    </ChartCard>
                    <ChartCard title="Registrations over time">
                        <BarPanel data={analytics.registrationsByMonth} title="Registrations" />
                    </ChartCard>
                    <ChartCard title="Booth traffic">
                        <BarPanel data={analytics.boothTraffic?.topBooths} title="Views" />
                    </ChartCard>
                    <ChartCard title="Booth occupancy">
                        <DonutPanel data={analytics.boothOccupancy} totalLabel="Booths" />
                    </ChartCard>
                    <ChartCard title="Application statuses">
                        <DonutPanel data={analytics.applicationStatuses} totalLabel="Applications" />
                    </ChartCard>
                    <ChartCard title="Reservation statuses">
                        <DonutPanel data={analytics.reservationStatuses} totalLabel="Reservations" />
                    </ChartCard>
                </div>
            )}

            {role === "Exhibitor" && (
                <div className="chart-grid">
                    <ChartCard title="Application status">
                        <DonutPanel data={analytics.applications} totalLabel="Applications" />
                    </ChartCard>
                    <ChartCard title="Booth reservations">
                        <DonutPanel data={analytics.reservations} totalLabel="Reservations" />
                    </ChartCard>
                    <ChartCard title="Booth traffic">
                        <BarPanel data={analytics.boothTraffic?.topBooths} title="Views" />
                    </ChartCard>
                </div>
            )}

            {role === "Attendee" && (
                <>
                    <div className="chart-grid">
                        <ChartCard title="My registrations" subtitle="Expo vs session">
                            <DonutPanel data={analytics.registrationsByType} totalLabel="Registrations" />
                        </ChartCard>
                        <ChartCard title="My session status" subtitle="Upcoming, attended, missed and cancelled">
                            <DonutPanel data={analytics.sessionStatuses} totalLabel="Sessions" />
                        </ChartCard>
                        <ChartCard title="My registrations by month" subtitle="Monthly activity">
                            <BarPanel data={analytics.registrationsByMonth} title="Registrations" />
                        </ChartCard>
                    </div>

                    <ChartCard
                        title="Your upcoming sessions"
                        action={
                            <Button as={Link} variant="bare" size="bare" className="!gap-1.5 !text-[13px] !text-steel-600 hover:underline" to="/dashboard?tab=registrations">
                                All registrations <ArrowRight className="h-4 w-4" />
                            </Button>
                        }
                    >
                        {analytics.upcomingSessions?.length ? (
                            <div className="divide-y divide-line">
                                {analytics.upcomingSessions.slice(0, 5).map((session) => (
                                    <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                        <div className="min-w-0">
                                            <p className="text-[13px] font-semibold text-slate-800">{session.title}</p>
                                            <p className="mt-0.5 text-xs text-muted">
                                                {session.expo?.title} · {session.location || "Location TBA"}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs text-slate-500">
                                                {formatDateTime(session.startTime)}
                                            </span>
                                            <StatusBadge value="Registered" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyState
                                title="No upcoming sessions"
                                description="Browse published expos and register for sessions you like."
                                action={<Button as={Link} variant="primary" size="sm" to="/expos">Explore expos</Button>}
                            />
                        )}
                    </ChartCard>
                </>
            )}

            {(role === "Admin" || role === "Organizer") && analytics.recentActivity?.length > 0 && (
                <ChartCard
                    title="Recent activity"
                    action={role === "Admin" ? <Link className="text-[13px] font-medium text-steel-600 hover:underline" to="/dashboard?tab=activity">View activity log</Link> : undefined}
                >
                    <div className="divide-y divide-line">
                        {analytics.recentActivity.slice(0, 6).map((log) => (
                            <ActivityItem
                                key={log._id}
                                icon={Clock3}
                                tone="steel"
                                title={log.description}
                                meta={`${log.actor?.fullName || "System"} · ${log.action}`}
                                time={formatDateTime(log.createdAt)}
                            />
                        ))}
                    </div>
                </ChartCard>
            )}

            <section className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-line bg-bg-lavender px-6 py-6">
                <div>
                    <h3 className="text-lg font-bold text-heading">Need help getting started?</h3>
                    <p className="mt-1 text-sm text-text">
                        Our help desk is available inside your workspace.
                    </p>
                </div>
                <Button as={Link} variant="primary" to="/dashboard/support">
                    Open help desk <ArrowRight className="h-4 w-4" />
                </Button>
            </section>
        </div>
    );
};

export default OverviewPanel;
