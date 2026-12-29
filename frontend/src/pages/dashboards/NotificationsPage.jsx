import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCheck, Inbox, Trash2 } from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import { useSocket } from "../../context/SocketContext";
import { useToast } from "../../context/ToastContext";
import Loading from "../../components/Loading";
import { EmptyState, ErrorState, Pagination } from "../../components/Ui";
import Button from "../../components/Button";
import {
    formatFullNotificationDate,
    formatRelativeTime,
    getNotificationActionLabel,
    getNotificationLink,
    getNotificationMeta,
    getNotificationPreview
} from "../../utils/notifications";

const NotificationsPage = () => {
    const navigate = useNavigate();
    const toast = useToast();
    const { socket, refreshCounts, unreadCount } = useSocket();
    const [filter, setFilter] = useState("all");
    const [page, setPage] = useState(1);

    const query = new URLSearchParams({ page: String(page), limit: "15" });
    if (filter === "unread") query.set("isRead", "false");
    if (filter === "read") query.set("isRead", "true");

    const { data, loading, error, run } = useAsync(
        () => http.get(`/notifications?${query.toString()}`),
        [filter, page]
    );

    const refresh = useCallback(() => {
        run().catch(() => {});
    }, [run]);

    useEffect(() => {
        if (!socket) return undefined;

        const events = [
            "notification:new",
            "notification:read",
            "notifications:read-all",
            "notification:deleted",
            "message:read"
        ];
        events.forEach((event) => socket.on(event, refresh));

        return () => events.forEach((event) => socket.off(event, refresh));
    }, [socket, refresh]);

    const markRead = async (id, event) => {
        event?.stopPropagation();

        try {
            await http.patch(`/notifications/${id}/read`);
            await Promise.all([run(), refreshCounts()]);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const markAll = async () => {
        try {
            const response = await http.patch("/notifications/read-all");
            toast.success(response.message);
            await Promise.all([run(), refreshCounts()]);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const remove = async (id, event) => {
        event?.stopPropagation();

        try {
            await http.delete(`/notifications/${id}`);
            toast.success("Notification removed.");
            await Promise.all([run(), refreshCounts()]);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const openNotification = async (item) => {
        const link = getNotificationLink(item);

        if (!item.isRead) {
            await markRead(item._id);
        }

        if (link) {
            navigate(link);
        }
    };

    const stopKey = (event) => event.stopPropagation();

    const emptyDescription = filter === "unread"
        ? "You have no unread notifications."
        : filter === "read"
            ? "No read notifications to show."
            : "You are all caught up.";

    return (
        <div>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-steel-600">
                        Account
                    </p>
                    <h1 className="mt-1 text-2xl font-extrabold text-heading">Notifications</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {unreadCount} unread · updates arrive instantly over Socket.IO.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <div className="flex rounded-xl bg-slate-100 p-1">
                        {[
                            ["all", "All"],
                            ["unread", "Unread"],
                            ["read", "Read"]
                        ].map(([value, label]) => (
                            <Button key={value} variant="bare" size="sm" type="button" onClick={() => { setFilter(value); setPage(1); }} className={`!rounded-lg !text-sm transition ${ filter === value ? "bg-white text-navy-700 shadow-sm" : "text-slate-500 hover:text-slate-800" }`}>
                                {label}
                            </Button>
                        ))}
                    </div>
                    <Button variant="secondary" size="sm" type="button" onClick={markAll} icon={CheckCheck}>Mark all read
                    </Button>
                </div>
            </div>

            <div className="card overflow-hidden">
                {loading ? (
                    <Loading label="Loading notifications…" />
                ) : error ? (
                    <ErrorState message={error.message} onRetry={run} />
                ) : data?.notifications?.length === 0 ? (
                    <EmptyState title="Nothing to show" description={emptyDescription} icon={Inbox} />
                ) : (
                    <div className="divide-y divide-line">
                        {data.notifications.map((item) => {
                            const meta = getNotificationMeta(item.type);
                            const Icon = meta.icon;
                            const link = getNotificationLink(item);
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
                                    className={`flex cursor-pointer gap-4 p-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-steel-600 hover:bg-app/70 ${
                                        item.isRead ? "bg-white opacity-80" : "bg-steel-100/50"
                                    }`}
                                >
                                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                        item.isRead ? "bg-slate-100 text-muted" : meta.iconWrap
                                    }`}>
                                        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                <h3 className="font-bold text-heading">{item.title}</h3>
                                                <span className={`badge ${meta.badge}`}>{meta.label}</span>
                                                {!item.isRead && (
                                                    <span className="h-2 w-2 rounded-full bg-steel-600" aria-label="Unread" />
                                                )}
                                            </div>
                                            <span
                                                className="text-xs text-muted"
                                                title={formatFullNotificationDate(item.createdAt)}
                                            >
                                                {formatRelativeTime(item.createdAt)}
                                            </span>
                                        </div>
                                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                                            {getNotificationPreview(item)}
                                        </p>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {link && (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    type="button"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        openNotification(item);
                                                    }}
                                                    onKeyDown={stopKey}
                                                >
                                                    {action}
                                                </Button>
                                            )}
                                            {!item.isRead && (
                                                <Button
                                                    variant="subtle"
                                                    size="sm"
                                                    type="button"
                                                    onClick={(event) => markRead(item._id, event)}
                                                    onKeyDown={stopKey}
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
                                                onKeyDown={stopKey}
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
                <Pagination pagination={data?.pagination} onPage={setPage} />
            </div>
        </div>
    );
};

export default NotificationsPage;
