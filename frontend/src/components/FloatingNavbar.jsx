import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
    CalendarDays,
    ChevronDown,
    House,
    Info,
    LayoutDashboard,
    LogOut,
    Mail,
    Menu,
    Search as SearchIcon,
    User as UserIcon,
    UserPlus,
    X
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { Avatar, PortalDropdown } from "./Ui";
import Button from "./Button";
import Logo from "./Logo";
import NotificationBell from "./NotificationBell";

const links = [
    { to: "/", label: "Home", icon: House, end: true },
    { to: "/expos", label: "Events", icon: CalendarDays },
    { to: "/about", label: "About", icon: Info },
    { to: "/contact", label: "Contact", icon: Mail }
];

const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition duration-200 ${
        isActive
            ? "bg-grad-primary text-white shadow-pill"
            : "text-white/85 hover:bg-white/10 hover:text-white"
    }`;

const SearchField = ({ value, onChange, onSubmit, id, compact = false }) => (
    <form onSubmit={onSubmit} className={compact ? "w-full" : "hidden xl:block"}>
        <label htmlFor={id} className="sr-only">
            Search events
        </label>
        <div
            className={`flex h-11 w-full items-center gap-2 rounded-full border border-white/40 bg-white/95 px-3 transition duration-200 focus-within:border-violet focus-within:ring-2 focus-within:ring-violet focus-within:ring-offset-2 focus-within:ring-offset-white sm:px-3.5 ${
                compact ? "" : "w-[240px] focus-within:w-[280px]"
            }`}
        >
            <SearchIcon className="h-4 w-4 shrink-0 text-royal" aria-hidden="true" />
            <input
                id={id}
                type="search"
                value={value}
                onChange={onChange}
                placeholder="Search Events..."
                className="min-w-0 flex-1 bg-transparent text-sm text-heading outline-none placeholder:text-royal/70"
            />
            <button
                type="submit"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-royal transition duration-200 hover:bg-lavender hover:text-pink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet"
                aria-label="Search events"
            >
                <SearchIcon className="h-4 w-4" />
            </button>
        </div>
    </form>
);

const FloatingNavbar = () => {
    const { user, isAuthenticated, logout } = useAuth();
    const { unreadCount } = useSocket();
    const navigate = useNavigate();
    const location = useLocation();
    const [open, setOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [query, setQuery] = useState("");
    const profileRef = useRef(null);
    const headerRef = useRef(null);

    useEffect(() => {
        const desktop = window.matchMedia("(min-width: 1024px)");
        const closeMobileMenu = (event) => {
            if (event.matches) {
                setOpen(false);
                setMenuOpen(false);
            }
        };

        closeMobileMenu(desktop);
        if (desktop.addEventListener) desktop.addEventListener("change", closeMobileMenu);
        else desktop.addListener(closeMobileMenu);
        return () => {
            if (desktop.removeEventListener) desktop.removeEventListener("change", closeMobileMenu);
            else desktop.removeListener(closeMobileMenu);
        };
    }, []);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 16);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    useEffect(() => {
        setOpen(false);
        setMenuOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        if (!open) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") setOpen(false);
        };
        const handlePointerDown = (event) => {
            if (headerRef.current && !headerRef.current.contains(event.target)) setOpen(false);
        };

        document.addEventListener("keydown", handleKeyDown);
        document.addEventListener("pointerdown", handlePointerDown);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.removeEventListener("pointerdown", handlePointerDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [open]);

    const closeAll = () => {
        setOpen(false);
        setMenuOpen(false);
    };

    const handleLogout = async () => {
        await logout();
        closeAll();
        navigate("/");
    };

    const submitSearch = (event) => {
        event.preventDefault();
        const term = query.trim();
        navigate(`/expos${term ? `?search=${encodeURIComponent(term)}` : ""}`);
        closeAll();
    };

    return (
        <header ref={headerRef} className="sticky top-4 z-topbar mx-4 mb-2 mt-4 max-w-[1280px] rounded-nav sm:mx-6 lg:mx-auto lg:px-0">
            <div
                className={`overflow-hidden rounded-nav border border-white/10 bg-midnight/90 shadow-card backdrop-blur-xl transition-shadow duration-300 ${
                    scrolled ? "shadow-lift" : ""
                }`}
            >
                <div className="flex h-[68px] items-center justify-between gap-3 px-4 sm:px-5">
                    <Logo variant="light" size="md" onClick={closeAll} />

                    <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
                        {links.map((link) => {
                            const Icon = link.icon;

                            return (
                                <NavLink
                                    key={link.to}
                                    to={link.to}
                                    end={link.end}
                                    onClick={closeAll}
                                    className={navLinkClass}
                                >
                                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                                    {link.label}
                                </NavLink>
                            );
                        })}
                    </nav>

                    <div className="hidden items-center gap-2.5 lg:flex">
                        <SearchField
                            id="desktop-event-search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            onSubmit={submitSearch}
                        />
                        {isAuthenticated ? (
                            <>
                                <NotificationBell dark />
                                <Button
                                    as={Link}
                                    variant="ghost"
                                    size="sm"
                                    to="/dashboard"
                                    icon={LayoutDashboard}
                                >
                                    Dashboard
                                </Button>
                                <div ref={profileRef} className="relative">
                                    <Button
                                        variant="bare"
                                        size="bare"
                                        type="button"
                                        aria-label="Open account menu"
                                        aria-expanded={menuOpen}
                                        className="flex items-center gap-2 rounded-full p-1 pr-2 text-white transition hover:bg-white/10"
                                        onClick={() => setMenuOpen((value) => !value)}
                                    >
                                        <Avatar name={user?.fullName} size="sm" src={user?.avatar} />
                                        <span className="max-w-24 truncate text-sm font-semibold">
                                            {user?.fullName?.split(" ")[0]}
                                        </span>
                                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                    </Button>
                                    <PortalDropdown
                                        open={menuOpen}
                                        onClose={() => setMenuOpen(false)}
                                        anchorRef={profileRef}
                                        align="right"
                                        className="w-56 overflow-hidden rounded-xl border border-line bg-white py-1.5 shadow-card"
                                    >
                                        <div className="border-b border-line px-4 py-3">
                                            <p className="truncate text-sm font-semibold text-heading">
                                                {user?.fullName}
                                            </p>
                                            <p className="truncate text-xs text-muted">{user?.email}</p>
                                            <span className="mt-1.5 inline-block rounded-md bg-lavender px-2 py-0.5 text-[11px] font-semibold text-royal">
                                                {user?.role}
                                            </span>
                                        </div>
                                        <Button
                                            as={Link}
                                            to="/profile"
                                            variant="bare"
                                            size="bare"
                                            icon={UserIcon}
                                            fullWidth
                                            className="!flex !justify-start !gap-2 !rounded-none px-4 py-2.5 !text-left !text-sm !text-text hover:bg-ice"
                                            onClick={closeAll}
                                        >
                                            My profile
                                        </Button>
                                        <Button
                                            variant="logout"
                                            fullWidth
                                            className="!flex !justify-start !gap-2 !rounded-none !px-4 !py-2.5 !text-left !text-sm hover:bg-danger-soft"
                                            type="button"
                                            onClick={handleLogout}
                                            icon={LogOut}
                                        >
                                            Log out
                                        </Button>
                                    </PortalDropdown>
                                </div>
                            </>
                        ) : (
                            <>
                                <Button
                                    as={Link}
                                    variant="nav-outline"
                                    size="sm"
                                    to="/login"
                                    icon={UserIcon}
                                >
                                    Login
                                </Button>
                                <Button
                                    as={Link}
                                    variant="primary"
                                    size="sm"
                                    to="/register"
                                    icon={UserPlus}
                                >
                                    Register
                                </Button>
                            </>
                        )}
                    </div>

                    <Button
                        variant="bare"
                        size="bare"
                        type="button"
                        aria-label="Toggle navigation"
                        aria-expanded={open}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-white transition hover:bg-white/10 lg:hidden"
                        onClick={() => setOpen((value) => !value)}
                    >
                        {open ? (
                            <X className="h-5 w-5" aria-hidden="true" />
                        ) : (
                            <Menu className="h-5 w-5" aria-hidden="true" />
                        )}
                    </Button>
                </div>

                {open && (
                    <div className="border-t border-white/10 bg-midnight/95 px-4 pb-4 pt-3 lg:hidden">
                        <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
                            {links.map((link) => {
                                const Icon = link.icon;
                                return (
                                    <NavLink
                                        key={link.to}
                                        to={link.to}
                                        end={link.end}
                                        onClick={closeAll}
                                        className={({ isActive }) =>
                                            `flex min-h-[48px] items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition ${
                                                isActive
                                                    ? "bg-grad-primary text-white shadow-pill"
                                                    : "text-white/85 hover:bg-white/10 hover:text-white"
                                            }`
                                        }
                                    >
                                        <Icon className="h-4 w-4" aria-hidden="true" />
                                        {link.label}
                                    </NavLink>
                                );
                            })}
                        </nav>
                        <div className="mt-3">
                            <SearchField
                                id="mobile-event-search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                onSubmit={submitSearch}
                                compact
                            />
                        </div>
                        <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
                            {isAuthenticated ? (
                                <>
                                    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                                        <Avatar name={user?.fullName} size="sm" src={user?.avatar} />
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-white">
                                                {user?.fullName}
                                            </p>
                                            <p className="truncate text-xs text-white/60">{user?.email}</p>
                                        </div>
                                    </div>
                                    <Button
                                        as={Link}
                                        variant="ghost"
                                        to="/dashboard"
                                        onClick={closeAll}
                                        icon={LayoutDashboard}
                                    >
                                        Dashboard
                                    </Button>
                                    <Button
                                        variant="logout"
                                        type="button"
                                        onClick={handleLogout}
                                        icon={LogOut}
                                        className="text-white/90 hover:bg-white/10"
                                    >
                                        Log out
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <Button
                                        as={Link}
                                        variant="nav-outline"
                                        to="/login"
                                        onClick={closeAll}
                                        icon={UserIcon}
                                    >
                                        Login
                                    </Button>
                                    <Button
                                        as={Link}
                                        variant="primary"
                                        to="/register"
                                        onClick={closeAll}
                                        icon={UserPlus}
                                    >
                                        Register
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </header>
    );
};

export default FloatingNavbar;
