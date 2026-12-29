import {
    Bell,
    CalendarCheck2,
    ClipboardCheck,
    MessageSquare,
    Ticket
} from "lucide-react";

import { formatDate, formatDateTime, truncate } from "./format";

const CATEGORIES = {
    message: {
        label: "Message",
        icon: MessageSquare,
        badge: "bg-ice text-deep-blue",
        iconWrap: "bg-ice text-deep-blue"
    },
    reservation: {
        label: "Reservation",
        icon: CalendarCheck2,
        badge: "bg-violet-50 text-violet-700",
        iconWrap: "bg-violet-50 text-violet-600"
    },
    application: {
        label: "Application",
        icon: ClipboardCheck,
        badge: "bg-indigo-50 text-indigo-700",
        iconWrap: "bg-indigo-50 text-indigo-600"
    },
    registration: {
        label: "Registration",
        icon: Ticket,
        badge: "bg-success-soft text-heading",
        iconWrap: "bg-success-soft text-heading"
    },
    system: {
        label: "System",
        icon: Bell,
        badge: "bg-slate-100 text-slate-600",
        iconWrap: "bg-slate-100 text-slate-500"
    }
};

const TYPE_CATEGORY = {
    NewMessage: "message",
    ReservationApproved: "reservation",
    ReservationRejected: "reservation",
    ApplicationApproved: "application",
    ApplicationRejected: "application",
    ExpoRegistration: "registration",
    SessionRegistration: "registration",
    ScheduleChange: "system",
    SessionReminder: "system",
    System: "system"
};

const isObject = (value) =>
    Boolean(value) && typeof value === "object" && !Array.isArray(value);

const safeData = (notification) =>
    isObject(notification?.data) ? notification.data : {};

export const getNotificationCategory = (type) =>
    TYPE_CATEGORY[type] || "system";

export const getNotificationMeta = (type) =>
    CATEGORIES[getNotificationCategory(type)] || CATEGORIES.system;

export const getNotificationLink = (notification) => {
    const data = safeData(notification);

    if (typeof data.link === "string" && data.link.startsWith("/")) {
        return data.link;
    }

    const type = notification?.type;

    if (type === "NewMessage") {
        if (data.conversationId) {
            return `/dashboard/messages?conversation=${encodeURIComponent(String(data.conversationId))}`;
        }
        if (data.senderId) {
            return `/dashboard/messages?user=${encodeURIComponent(String(data.senderId))}`;
        }
        return "/dashboard/messages";
    }

    if (type === "ReservationApproved" || type === "ReservationRejected") {
        return data.expoId
            ? `/dashboard?tab=reservations&expo=${encodeURIComponent(String(data.expoId))}`
            : "/dashboard?tab=reservations";
    }

    if (type === "ApplicationApproved" || type === "ApplicationRejected") {
        return data.expoId
            ? `/dashboard?tab=applications&expo=${encodeURIComponent(String(data.expoId))}`
            : "/dashboard?tab=applications";
    }

    if (type === "ExpoRegistration" || type === "SessionRegistration") {
        return data.expoId
            ? `/expos/${encodeURIComponent(String(data.expoId))}`
            : "/dashboard?tab=registrations";
    }

    if (type === "ScheduleChange" || type === "SessionReminder") {
        return data.expoId
            ? `/expos/${encodeURIComponent(String(data.expoId))}`
            : "/dashboard";
    }

    if (data.ticketId) return "/dashboard/support";
    if (data.feedbackId) return "/dashboard?tab=feedback";

    return "";
};

export const getNotificationActionLabel = (notification) => {
    const category = getNotificationCategory(notification?.type);
    const link = getNotificationLink(notification);

    if (!link) return "";
    if (category === "message") return "Open conversation";
    if (category === "reservation") return "View reservation";
    if (category === "application") return "View application";
    if (category === "registration") {
        return String(getNotificationLink(notification)).startsWith("/expos/")
            ? "View expo"
            : "View registration";
    }
    if (String(link).includes("support")) return "Open support";
    if (String(link).includes("feedback")) return "View feedback";
    return "Open";
};

export const getNotificationPreview = (notification) => {
    const preview = truncate(notification?.message || "", 100);
    const count = Number(safeData(notification).messageCount);

    if (Number.isFinite(count) && count > 1) {
        return `${count} unread messages · ${preview}`;
    }

    return preview;
};

export const formatRelativeTime = (value) => {
    if (!value) return "";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

    if (seconds < 60) return "just now";

    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;

    return formatDate(value);
};

export const formatFullNotificationDate = (value) => formatDateTime(value);