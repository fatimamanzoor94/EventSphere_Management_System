import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
    Bell,
    CalendarDays,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    LayoutDashboard,
    LogOut,
    Menu,
    MessageSquare,
    Search,
    Settings2,
    ShieldCheck,
    Store,
    User as UserIcon,
    Users,
    X
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { Avatar, PortalDropdown, PortalOverlay } from "./Ui";
import Button from "./Button";
import Logo from "./Logo";
import NotificationBell from "./NotificationBell";

const navigation = {
    Admin: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "users", label: "Users", icon: Users },
        { id: "expos", label: "Expos", icon: CalendarDays },
        { id: "activity", label: "Activity log", icon: ShieldCheck },
        { id: "reports", label: "Reports", icon: Settings2 },
        { id: "feedback", label: "Feedback", icon: MessageSquare }
    ],
    Organizer: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "expos", label: "My expos", icon: CalendarDays },
        { id: "venue", label: "Halls & booths", icon: Store },
        { id: "floorplans", label: "Floor plans", icon: Settings2 },
        { id: "applications", label: "Applications", icon: Users },
        { id: "reservations", label: "Reservations", icon: ShieldCheck },
        { id: "sessions", label: "Speakers & sessions", icon: MessageSquare }
    ],
    Exhibitor: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "profile", label: "Company profile", icon: Store },
        { id: "applications", label: "My applications", icon: CalendarDays },
        { id: "reservations", label: "Booth reservations", icon: ShieldCheck },
        { id: "directory", label: "Exhibitor directory", icon: Users }
    ],
    Attendee: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "registrations", label: "My registrations", icon: CalendarDays },
        { id: "bookmarks", label: "Bookmarks", icon: ShieldCheck },
        { id: "explore", label: "Explore expo", icon: Store },
        { id: "feedback", label: "Give feedback", icon: MessageSquare }
    ]
};

const shared = [
    { to: "/dashboard/notifications", label: "Notifications", icon: Bell },
    { to: "/dashboard/messages", label: "Messages", icon: MessageSquare },
    { to: "/dashboard/support", label: "Help & support", icon: ShieldCheck },
    { to: "/profile", label: "Profile & privacy", icon: UserIcon }
];

/** Rendered once for the desktop rail and once inside the mobile portal drawer. */
const SidebarPanel = ({
    items,
    activeTab,
    isDashboard,
    unreadCount,
    messageUnreadCount,
    onLogout,
    onNavigate,
    mobile = false
}) => (
    <aside
        className={`flex w-[230px] flex-col overflow-hidden border-r border-line bg-white ${
            mobile
                ? "mobile-drawer relative shrink-0"
                : "fixed inset-y-0 left-0 z-sidebar hidden transition-transform duration-200 ease-soft lg:flex lg:translate-x-0"
        }`}
    >
        <div className={`flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line ${mobile ? "px-4" : "px-5"}`}>
            <Logo
                variant="dark"
                size={mobile ? "sm" : "md"}
                to="/dashboard"
                onClick={onNavigate}
                className="shrink-0"
            />
            <Button
                variant="icon-neutral"
                size="icon"
                icon={X}
                className={`shrink-0 ${mobile ? "" : "lg:hidden"}`}
                onClick={onNavigate}
                aria-label="Close menu"
            />
        </div>

        <nav className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-5">
            <p className="nav-heading px-3">WORKSPACE</p>
            <div className="space-y-0.5">
                {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = isDashboard && activeTab === item.id;

                    return (
                        <Link
                            key={item.id}
                            to={`/dashboard?tab=${item.id}`}
                            onClick={onNavigate}
                            className={`side-link ${isActive ? "active" : ""}`}
                        >
                            <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
                            <span className="truncate">{item.label}</span>
                        </Link>
                    );
                })}
            </div>

            <p className="nav-heading px-3">ACCOUNT</p>
            <div className="space-y-0.5">
                {shared.map((item) => {
                    const Icon = item.icon;
                    return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={onNavigate}
                            className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}
                        >
                            <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
                            <span className="flex-1 truncate">{item.label}</span>
                            {item.to.includes("notifications") && unreadCount > 0 && (
                                <span className="rounded-full bg-pink-soft px-1.5 py-0.5 text-[10px] font-bold text-pink-600">
                                    {unreadCount}
                                </span>
                            )}
                            {item.to.includes("messages") && messageUnreadCount > 0 && (
                                <span className="rounded-full bg-lavender px-1.5 py-0.5 text-[10px] font-bold text-royal">
                                    {messageUnreadCount}
                                </span>
                            )}
                        </NavLink>
                    );
                })}
            </div>
        </nav>

        <div className="shrink-0 border-t border-line p-3">
            <Button
                variant="logout"
                icon={LogOut}
                fullWidth
                className="!justify-start"
                onClick={onLogout}
            >
                Log out
            </Button>
        </div>
    </aside>
);

const DashboardLayout = () => {
    const { user, role, logout } = useAuth();
    const { unreadCount, messageUnreadCount } = useSocket();
    const location = useLocation();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [search, setSearch] = useState("");
    const searchRef = useRef(null);
    const profileRef = useRef(null);

    useEffect(() => {
        setSidebarOpen(false);
        setProfileOpen(false);
    }, [location.pathname, location.search]);

    useEffect(() => {
        const desktop = window.matchMedia("(min-width: 1024px)");
        const closeMobileLayers = (event) => {
            if (event.matches) {
                setSidebarOpen(false);
                setProfileOpen(false);
            }
        };

        closeMobileLayers(desktop);
        if (desktop.addEventListener) desktop.addEventListener("change", closeMobileLayers);
        else desktop.addListener(closeMobileLayers);
        return () => {
            if (desktop.removeEventListener) desktop.removeEventListener("change", closeMobileLayers);
            else desktop.removeListener(closeMobileLayers);
        };
    }, []);

    const activeTab = new URLSearchParams(location.search).get("tab") || "overview";
    const items = navigation[role] || [];

    const searchResults = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return [];
        const all = [
            ...items.map((item) => ({
                label: item.label,
                to: `/dashboard?tab=${item.id}`,
                icon: item.icon
            })),
            ...shared
        ];
        return all.filter((item) => item.label.toLowerCase().includes(term)).slice(0, 6);
    }, [search, items]);

    const handleLogout = async () => {
        await logout();
        navigate("/");
    };

    return (
        <div className="min-h-screen bg-ice">
            <SidebarPanel
                items={items}
                activeTab={activeTab}
                isDashboard={location.pathname === "/dashboard"}
                unreadCount={unreadCount}
                messageUnreadCount={messageUnreadCount}
                onLogout={handleLogout}
            />

            <PortalOverlay
                open={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                className="flex items-stretch lg:hidden"
                contentClassName="z-sidebar h-full min-h-0"
                ariaLabel="Navigation menu"
            >
                <SidebarPanel
                    mobile
                    items={items}
                    activeTab={activeTab}
                    isDashboard={location.pathname === "/dashboard"}
                    unreadCount={unreadCount}
                    messageUnreadCount={messageUnreadCount}
                    onLogout={handleLogout}
                    onNavigate={() => setSidebarOpen(false)}
                />
            </PortalOverlay>

            <div className="lg:pl-[230px]">
                <header className="sticky top-0 z-topbar flex h-16 items-center justify-between gap-4 border-b border-line bg-white px-4 sm:px-6">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <Button
                            variant="icon-neutral"
                            size="icon"
                            icon={Menu}
                            className="lg:hidden"
                            onClick={() => setSidebarOpen(true)}
                            aria-label="Open menu"
                        />
                        <div ref={searchRef} className="relative w-full max-w-md">
                            <Search
                                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                                strokeWidth={1.75}
                            />
                            <input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search pages..."
                                aria-label="Search pages"
                                className="pill-input w-full pl-11 shadow-pill"
                            />
                            <PortalDropdown
                                open={Boolean(search.trim())}
                                onClose={() => setSearch("")}
                                anchorRef={searchRef}
                                align="left"
                                offset={6}
                                matchAnchorWidth
                                className="overflow-hidden rounded-field border border-line bg-white shadow-lift"
                            >
                                {searchResults.length ? (
                                    searchResults.map((result) => {
                                        const Icon = result.icon;
                                        return (
                                            <Button
                                                key={result.to}
                                                variant="bare"
                                                size="bare"
                                                icon={Icon}
                                                fullWidth
                                                className="!flex !justify-start !gap-2 !rounded-none px-4 py-2.5 !text-left !text-[13px] !text-text hover:bg-bg-soft [&>svg]:text-primary"
                                                onClick={() => {
                                                    navigate(result.to);
                                                    setSearch("");
                                                }}
                                            >
                                                {result.label}
                                            </Button>
                                        );
                                    })
                                ) : (
                                    <p className="px-4 py-3 text-xs text-muted">
                                        No matching pages
                                    </p>
                                )}
                            </PortalDropdown>
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                        <Button
                            as={Link}
                            to="/"
                            variant="secondary"
                            size="sm"
                            icon={ChevronLeft}
                            className="hidden sm:inline-flex"
                        >
                            View site
                        </Button>
                        <NotificationBell />
                        <div ref={profileRef} className="relative">
                            <Button
                                variant="bare"
                                size="bare"
                                icon={ChevronDown}
                                iconPosition="right"
                                className="!flex !gap-2 rounded-full p-0.5 hover:bg-bg-soft [&>svg]:hidden sm:[&>svg]:block"
                                onClick={() => setProfileOpen((open) => !open)}
                                aria-expanded={profileOpen}
                            >
                                <span aria-hidden="true">
                                    <Avatar name={user?.fullName} size="sm" src={user?.avatar} />
                                </span>
                                <span className="sr-only">Account menu</span>
                            </Button>
                            <PortalDropdown
                                open={profileOpen}
                                onClose={() => setProfileOpen(false)}
                                anchorRef={profileRef}
                                align="right"
                                offset={4}
                                className="w-56 overflow-hidden rounded-field border border-line bg-white shadow-lift"
                            >
                                <div className="border-b border-line px-4 py-3">
                                    <p className="truncate text-[13px] font-semibold text-heading">
                                        {user?.fullName}
                                    </p>
                                    <p className="text-xs text-muted">{role}</p>
                                </div>
                                <Button
                                    as={Link}
                                    to="/profile"
                                    variant="bare"
                                    size="bare"
                                    icon={UserIcon}
                                    fullWidth
                                    className="!flex !justify-start !gap-2 !rounded-none px-4 py-2.5 !text-left !text-[13px] !text-muted hover:bg-bg-soft"
                                >
                                    Profile & privacy
                                </Button>
                                <Button
                                    variant="logout"
                                    size="bare"
                                    icon={LogOut}
                                    fullWidth
                                    className="!flex !justify-start !gap-2 !rounded-none px-4 py-2.5 !text-left !text-[13px]"
                                    onClick={handleLogout}
                                >
                                    Log out
                                </Button>
                            </PortalDropdown>
                        </div>
                    </div>
                </header>

                <main className="mx-auto max-w-[1440px] p-3 sm:p-5 lg:p-6">
                    <div className="app-shell p-4 sm:p-6 lg:p-7">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
};

export default DashboardLayout;
