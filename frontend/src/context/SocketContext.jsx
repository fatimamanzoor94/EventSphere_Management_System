import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { http } from "../api/client";
import { useToast } from "./ToastContext";

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

export const SocketProvider = ({ children }) => {
    const { isAuthenticated } = useAuth();
    const toast = useToast();
    const [socket, setSocket] = useState(null);
    const [connected, setConnected] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [messageUnreadCount, setMessageUnreadCount] = useState(0);
    const seenToasts = useRef(new Set());

    /** Both badges share this one source of truth. */
    const refreshCounts = useCallback(async () => {
        if (!isAuthenticated) {
            setUnreadCount(0);
            setMessageUnreadCount(0);
            return;
        }

        try {
            const [notifications, messages] = await Promise.all([
                http.get("/notifications/unread-count"),
                http.get("/messaging/unread-count")
            ]);
            setUnreadCount(notifications.count || 0);
            setMessageUnreadCount(messages.count || 0);
        } catch {
            // Keep the last known counts — a later socket event will resync them.
        }
    }, [isAuthenticated]);

    /** Kept for existing callers; now refreshes the shared count state. */
    const refreshUnread = useCallback(async () => {
        await refreshCounts();
    }, [refreshCounts]);

    useEffect(() => {
        refreshCounts();
    }, [refreshCounts]);

    const showToastOnce = useCallback(
        (key, message) => {
            if (seenToasts.current.has(key)) return;
            seenToasts.current.add(key);

            /* Bound memory without affecting active toasts. */
            if (seenToasts.current.size > 100) {
                const oldest = seenToasts.current.values().next().value;
                seenToasts.current.delete(oldest);
            }

            toast.info(message);
        },
        [toast]
    );

    useEffect(() => {
        if (!isAuthenticated) {
            setConnected(false);
            setSocket(null);
            return undefined;
        }

        const connection = io(SOCKET_URL, {
            withCredentials: true,
            transports: ["websocket", "polling"],
            reconnectionAttempts: 5
        });

        connection.on("connect", () => {
            setConnected(true);
            refreshCounts();
        });
        connection.on("disconnect", () => setConnected(false));
        connection.on("connect_error", () => setConnected(false));

        connection.on("notification:new", (payload) => {
            if (typeof payload?.unreadCount === "number") {
                setUnreadCount(payload.unreadCount);
            } else {
                refreshCounts();
            }

            /*
             * NewMessage already has a message:new toast, and expo registration
             * stays quiet as before. One event must produce only one toast.
             */
            if (
                payload?.type &&
                payload.type !== "NewMessage" &&
                payload.type !== "ExpoRegistration"
            ) {
                showToastOnce(
                    `notification:${payload?.id || `${payload.type}-${payload?.title}`}`,
                    payload.title || "You have a new notification."
                );
            }
        });

        connection.on("message:new", (payload) => {
            if (typeof payload?.unreadCount === "number") {
                setMessageUnreadCount(payload.unreadCount);
            } else {
                refreshCounts();
            }

            showToastOnce(
                `message:${payload?.id}`,
                payload?.sender?.fullName
                    ? `New message from ${payload.sender.fullName}`
                    : "You have a new message."
            );
        });

        connection.on("message:read", (payload) => {
            if (typeof payload?.unreadCount === "number") {
                setMessageUnreadCount(payload.unreadCount);
            }
            if (typeof payload?.notificationUnreadCount === "number") {
                setUnreadCount(payload.notificationUnreadCount);
            }
        });

        connection.on("notification:read", (payload) => {
            if (typeof payload?.unreadCount === "number") {
                setUnreadCount(payload.unreadCount);
            }
        });

        connection.on("notifications:read-all", () => setUnreadCount(0));

        connection.on("notification:deleted", (payload) => {
            if (typeof payload?.unreadCount === "number") {
                setUnreadCount(payload.unreadCount);
            }
        });

        setSocket(connection);

        return () => {
            connection.removeAllListeners();
            connection.disconnect();
        };
    }, [isAuthenticated, toast, refreshCounts, showToastOnce]);

    const joinExpo = useCallback(
        (expoId) => {
            socket?.emit("join:expo", expoId);
        },
        [socket]
    );

    const leaveExpo = useCallback(
        (expoId) => {
            socket?.emit("leave:expo", expoId);
        },
        [socket]
    );

    const value = useMemo(
        () => ({
            socket,
            connected,
            unreadCount,
            setUnreadCount,
            messageUnreadCount,
            setMessageUnreadCount,
            refreshCounts,
            refreshUnread,
            joinExpo,
            leaveExpo
        }),
        [
            socket,
            connected,
            unreadCount,
            messageUnreadCount,
            refreshCounts,
            refreshUnread,
            joinExpo,
            leaveExpo
        ]
    );

    return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};

export const useSocket = () => {
    const context = useContext(SocketContext);

    if (!context) {
        throw new Error("useSocket must be used inside a SocketProvider.");
    }

    return context;
};
