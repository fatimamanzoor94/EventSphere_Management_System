import { Suspense, lazy } from "react";
import { useSearchParams } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import Loading from "../../components/Loading";
import RouteErrorBoundary from "../../components/RouteErrorBoundary";
import { EmptyState } from "../../components/Ui";

const OverviewPanel = lazy(() => import("./panels/OverviewPanel"));
const AdminActivityPanel = lazy(() => import("./panels/AdminPanels").then((m) => ({ default: m.AdminActivityPanel })));
const AdminExposPanel = lazy(() => import("./panels/AdminPanels").then((m) => ({ default: m.AdminExposPanel })));
const AdminFeedbackPanel = lazy(() => import("./panels/AdminPanels").then((m) => ({ default: m.AdminFeedbackPanel })));
const AdminReportsPanel = lazy(() => import("./panels/AdminPanels").then((m) => ({ default: m.AdminReportsPanel })));
const AdminUsersPanel = lazy(() => import("./panels/AdminPanels").then((m) => ({ default: m.AdminUsersPanel })));

const OrganizerExposPanel = lazy(() => import("./panels/OrganizerPanels").then((m) => ({ default: m.OrganizerExposPanel })));
const OrganizerFloorPlansPanel = lazy(() => import("./panels/OrganizerPanels").then((m) => ({ default: m.OrganizerFloorPlansPanel })));
const OrganizerApplicationsPanel = lazy(() => import("./panels/OrganizerPanels").then((m) => ({ default: m.OrganizerApplicationsPanel })));
const OrganizerReservationsPanel = lazy(() => import("./panels/OrganizerPanels").then((m) => ({ default: m.OrganizerReservationsPanel })));
const OrganizerSessionsPanel = lazy(() => import("./panels/OrganizerPanels").then((m) => ({ default: m.OrganizerSessionsPanel })));
const OrganizerVenuePanel = lazy(() => import("./panels/OrganizerVenuePanel"));

const ExhibitorProfilePanel = lazy(() => import("./panels/ExhibitorPanels").then((m) => ({ default: m.ExhibitorProfilePanel })));
const ExhibitorApplicationsPanel = lazy(() => import("./panels/ExhibitorPanels").then((m) => ({ default: m.ExhibitorApplicationsPanel })));
const ExhibitorReservationsPanel = lazy(() => import("./panels/ExhibitorPanels").then((m) => ({ default: m.ExhibitorReservationsPanel })));
const ExhibitorDirectoryPanel = lazy(() => import("./panels/ExhibitorPanels").then((m) => ({ default: m.ExhibitorDirectoryPanel })));

const AttendeeRegistrationsPanel = lazy(() => import("./panels/AttendeePanels").then((m) => ({ default: m.AttendeeRegistrationsPanel })));
const AttendeeBookmarksPanel = lazy(() => import("./panels/AttendeePanels").then((m) => ({ default: m.AttendeeBookmarksPanel })));
const AttendeeExplorePanel = lazy(() => import("./panels/AttendeePanels").then((m) => ({ default: m.AttendeeExplorePanel })));
const AttendeeFeedbackPanel = lazy(() => import("./panels/AttendeePanels").then((m) => ({ default: m.AttendeeFeedbackPanel })));

const panels = {
    Admin: {
        overview: { label: "Overview", Component: OverviewPanel },
        users: { label: "Users", Component: AdminUsersPanel },
        expos: { label: "Expos", Component: AdminExposPanel },
        activity: { label: "Activity log", Component: AdminActivityPanel },
        reports: { label: "Reports", Component: AdminReportsPanel },
        feedback: { label: "Feedback", Component: AdminFeedbackPanel }
    },
    Organizer: {
        overview: { label: "Overview", Component: OverviewPanel },
        expos: { label: "My expos", Component: OrganizerExposPanel },
        venue: { label: "Halls & booths", Component: OrganizerVenuePanel },
        floorplans: { label: "Floor plans", Component: OrganizerFloorPlansPanel },
        applications: { label: "Applications", Component: OrganizerApplicationsPanel },
        reservations: { label: "Reservations", Component: OrganizerReservationsPanel },
        sessions: { label: "Speakers & sessions", Component: OrganizerSessionsPanel }
    },
    Exhibitor: {
        overview: { label: "Overview", Component: OverviewPanel },
        profile: { label: "Company profile", Component: ExhibitorProfilePanel },
        applications: { label: "My applications", Component: ExhibitorApplicationsPanel },
        reservations: { label: "Booth reservations", Component: ExhibitorReservationsPanel },
        directory: { label: "Exhibitor directory", Component: ExhibitorDirectoryPanel }
    },
    Attendee: {
        overview: { label: "Overview", Component: OverviewPanel },
        registrations: { label: "My registrations", Component: AttendeeRegistrationsPanel },
        bookmarks: { label: "Bookmarks", Component: AttendeeBookmarksPanel },
        explore: { label: "Explore expo", Component: AttendeeExplorePanel },
        feedback: { label: "Give feedback", Component: AttendeeFeedbackPanel }
    }
};

const DashboardPage = () => {
    const { role } = useAuth();
    const [params] = useSearchParams();

    const rolePanels = panels[role] || {};
    const tab = params.get("tab") || "overview";
    const active = rolePanels[tab];

    if (!active) {
        return (
            <div className="card">
                <EmptyState
                    title="This section is not available"
                    description="Choose a workspace section from the sidebar to continue."
                />
            </div>
        );
    }

    const { Component } = active;

    return (
        <RouteErrorBoundary>
            <Suspense fallback={<Loading label="Loading section..." />}>
                <Component key={`${role}-${tab}`} />
            </Suspense>
        </RouteErrorBoundary>
    );
};

export default DashboardPage;
