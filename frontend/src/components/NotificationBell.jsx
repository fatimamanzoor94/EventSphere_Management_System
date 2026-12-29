import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Trash2 } from "lucide-react";

import { http } from "../api/client";
import { useSocket } from "../context/SocketContext";
import { useToast } from "../context/ToastContext";
import { PortalDropdown } from "./Ui";
import Button from "./Button";
import {
    formatFullNotificationDate,
    formatRelativeTime,
    getNotificationActionLabel,
    getNotificationLink,
    getNotificationMeta,
    getNotificationPreview
} from "../utils/notifications";

const NotificationBell = ({ dark = false }) => {
    const navigate = useNavigate();
    const toast = useToast();
    const { socket, unreadCount, refreshCounts } = useSocket();
    const anchorRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);

    const load = useCallback(async () => {
        if (!open) return;

        setLoading(true);
        try {
            const response = await http.get("/notifications?page=1&limit=5");
            setItems(response.notifications || []);
        } catch {
            // The dropdown simply keeps its previous list if a refresh fails.
        } finally {
            setLoading(false);
        }
    }, [open]);

    useEffect(() => {
        load();
    }, [load, socket]);

    useEffect(() => {
        if (!socket) return undefined;

        const events = [
            "notification:new",
            "notification:read",
            "notifications:read-all",
            "notification:deleted",
            "message:read"
        ];
        events.forEach((event) => socket.on(event, load));

        return () => events.forEach((event) => socket.off(event, load));
    }, [socket, load]);

    const markRead = async (id, event) => {
        event?.stopPropagation();

        try {
            await http.patch(`/notifications/${id}/read`);
            setItems((current) =>
                current.map((item) =>
                    item._id === id ? { ...item, isRead: true, readAt: new Date() } : item
                )
            );
            refreshCounts();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const remove = async (id, event) => {
        event?.stopPropagation();

        try {
            await http.delete(`/notifications/${id}`);
            setItems((current) => current.filter((item) => item._id !== id));
            refreshCounts();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const openNotification = async (item) => {
        const link = getNotificationLink(item);
        setOpen(false);

        if (!item.isRead) {
            await markRead(item._id);
        }

        if (link) {
            navigate(link);
        }
    };

    return (
        <div ref={anchorRef} className="relative">
            <Button
                variant="bare"
                size="bare"
                type="button"
                icon={Bell}
                aria-label={unreadCount > 0 ? `Notifications (${unreadCount})` : "Notifications"}
                aria-expanded={open}
                className={`relative h-9 w-9 rounded-full p-0 transition ${
                    dark
                        ? "text-white/80 hover:bg-white/10 hover:text-white"
                        : "text-muted hover:bg-bg-soft"
                }`}
                onClick={() => setOpen((value) => !value)}
            >
                {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-violet-500 px-1 text-[10px] font-bold text-white">
                        {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                )}
            </Button>

            <PortalDropdown
                open={open}
                onClose={() => setOpen(false)}
                anchorRef={anchorRef}
                align="right"
                offset={8}
                className="w-[min(400px,calc(100vw-1rem))] overflow-hidden rounded-field border border-line bg-white shadow-lift"
            >
                <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                    <p className="text-sm font-bold text-heading">Notifications</p>
                    <span className="text-[11px] text-muted">
                        {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
                    </span>
                </div>

                {loading ? (
                    <p className="px-4 py-5 text-center text-xs text-muted">
                        Loading…
                    </p>
                ) : items.length === 0 ? (
                    <p className="px-4 py-5 text-center text-xs text-muted">
                        No notifications yet.
                    </p>
                ) : (
                    <div className="thin-scroll max-h-[420px] w-full min-w-0 divide-y divide-line overflow-x-hidden overflow-y-auto">
                        {items.map((item) => {
                            const meta = getNotificationMeta(item.type);
                            const Icon = meta.icon;
                            const action = getNotificationActionLabel(item);

                            return (
                                <div
                                    key={item._id}
                                    role="button"
                                    tabIndex={0}
                                    aria-label={`${item.title}. ${getNotificationPreview(item)}. ${action || "Mark as read"}`}
                                    onClick={() => openNotification(item)}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter" || event.key === " ") {
                                            event.preventDefault();
                                            openNotification(item);
                                        }
                                    }}
                                    className={`flex w-full min-w-0 cursor-pointer gap-3 overflow-hidden px-4 py-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-steel-600 hover:bg-app ${
                                        item.isRead ? "bg-white opacity-75" : "bg-lavender-100/60"
                                    }`}
                                >
                                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.iconWrap}`}>
                                        <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex min-w-0 items-start justify-between gap-2">
                                            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-heading">
                                                {item.title}
                                            </p>
                                            <span className="flex shrink-0 items-center gap-1.5">
                                                <span
                                                    className="whitespace-nowrap text-[10px] text-muted"
                                                    title={formatFullNotificationDate(item.createdAt)}
                                                >
                                                    {formatRelativeTime(item.createdAt)}
                                                </span>
                                                {!item.isRead && (
                                                    <span
                                                        className="h-2 w-2 shrink-0 rounded-full bg-violet-500"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                            </span>
                                        </div>
                                        <p className="mt-1 line-clamp-2 break-words text-xs leading-relaxed text-muted">
                                            {getNotificationPreview(item)}
                                        </p>
                                        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
                                            <span className={`badge shrink-0 ${meta.badge}`}>{meta.label}</span>
                                            {!item.isRead && (
                                                <Button
                                                    variant="subtle"
                                                    size="sm"
                                                    type="button"
                                                    icon={CheckCheck}
                                                    onClick={(event) => markRead(item._id, event)}
                                                    className="shrink-0 !text-[11px]"
                                                >
                                                    Mark read
                                                </Button>
                                            )}
                                            <Button
                                                variant="subtle"
                                                size="sm"
                                                type="button"
                                                icon={Trash2}
                                                onClick={(event) => remove(item._id, event)}
                                                className="shrink-0 !text-[11px]"
                                            >
                                                Delete
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                <Link
                    to="/dashboard/notifications"
                    onClick={() => setOpen(false)}
                    className="block border-t border-line px-4 py-3 text-center text-xs font-bold text-steel-600 transition hover:bg-app"
                >
                    View all notifications
                </Link>
            </PortalDropdown>
        </div>
    );
};

export default NotificationBell;
