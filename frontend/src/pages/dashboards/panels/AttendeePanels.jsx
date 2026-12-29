import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    Bookmark,
    CalendarDays,
    CalendarPlus,
    CheckCircle2,
    Clock3,
    Compass,
    ExternalLink,
    MapPin,
    Send,
    Star,
    TicketCheck,
    Trash2,
    XCircle
} from "lucide-react";

import { http } from "../../../api/client";
import { useAsync } from "../../../hooks/useAsync";
import { useExpoLiveUpdates } from "../../../hooks/useExpoLiveUpdates";
import { useSocket } from "../../../context/SocketContext";
import { useToast } from "../../../context/ToastContext";
import Loading from "../../../components/Loading";
import { EmptyState, ErrorState, Field, Modal, StatusBadge } from "../../../components/Ui";
import { formatDate, formatDateTime, formatTime } from "../../../utils/format";
import { PanelIntro, ResponsiveTable } from "./shared";
import Button from "../../../components/Button";

const DATA_CHANGED_EVENT = "eventsphere:attendee-data-changed";
const notifyDataChanged = () => window.dispatchEvent(new Event(DATA_CHANGED_EVENT));

const useDataChanged = (run) => {
    useEffect(() => {
        const handler = () => run().catch(() => {});
        window.addEventListener(DATA_CHANGED_EVENT, handler);
        return () => window.removeEventListener(DATA_CHANGED_EVENT, handler);
    }, [run]);
};

const toId = (value) => String(value?._id || value || "");
const sessionTitle = (session) => session?.title || "Session";
const sessionDescription = (session) => {
    const desc = String(session?.description || "").trim();
    const title = String(session?.title || "").trim();
    if (!desc || desc === title) return "";
    return desc;
};

const overlapText = (overlap) => {
    if (!overlap) return "another session";
    const when = overlap.startTime
        ? `${formatDateTime(overlap.startTime)}${overlap.endTime ? ` – ${formatTime(overlap.endTime)}` : ""}`
        : "overlapping time";
    return `${overlap.title || "another session"} (${when})`;
};

const ConfirmDialog = ({ open, title, message, confirmLabel = "Confirm", confirmVariant = "danger", cancelLabel, busy, onClose, onConfirm }) => (
    <Modal
        open={open}
        onClose={busy ? () => {} : onClose}
        title={title}
        size="sm"
        busy={busy}
        cancelLabel={cancelLabel}
        footer={
            <Button variant={confirmVariant} loading={busy} disabled={busy} onClick={onConfirm}>
                {confirmLabel}
            </Button>
        }
    >
        <p className="text-sm leading-relaxed text-slate-700">{message}</p>
    </Modal>
);

const SessionActionButtons = ({
    session,
    expoId,
    isRegistered,
    isBookmarked,
    isExpoRegistered,
    busyKey,
    onRegister,
    onCancel,
    onToggleBookmark
}) => {
    const id = toId(session);
    const started = session?.startTime && new Date(session.startTime).getTime() <= Date.now();
    const cancelled = session?.status === "Cancelled";
    const capacity = Number.isFinite(Number(session?.capacity)) ? Number(session.capacity) : null;
    const registeredCount = Number(session?.registeredCount || 0);
    const remaining = capacity === null ? null : Math.max(capacity - registeredCount, 0);
    const full = !isRegistered && capacity !== null && remaining <= 0;
    const registerDisabled =
        isRegistered ||
        cancelled ||
        started ||
        full ||
        busyKey === `register-${id}` ||
        busyKey === `cancel-${id}`;

    let registerLabel = "Register";
    if (isRegistered) registerLabel = "Registered";
    else if (cancelled) registerLabel = "Cancelled";
    else if (started) registerLabel = "Session started";
    else if (full) registerLabel = "Session full";
    else if (busyKey === `register-${id}`) registerLabel = "Registering…";

    return (
        <div className="mt-4 flex flex-wrap items-center gap-2">
            {!isRegistered && !isExpoRegistered && !cancelled && !started ? (
                <Button
                    as={Link}
                    variant="secondary"
                    size="sm"
                    to={expoId ? `/expos/${expoId}` : "/expos"}
                    icon={TicketCheck}
                >
                    Register for the expo first
                </Button>
            ) : (
                <Button
                    variant={isRegistered ? "secondary" : "primary"}
                    size="sm"
                    type="button"
                    disabled={registerDisabled}
                    loading={busyKey === `register-${id}`}
                    onClick={() => onRegister(session)}
                    icon={isRegistered ? CheckCircle2 : CalendarPlus}
                    className={isRegistered ? "!border-success/30 !bg-success-soft !text-heading" : ""}
                >
                    {registerLabel}
                </Button>
            )}

            {isRegistered && !started && (
                <Button
                    variant="danger-outline"
                    size="sm"
                    type="button"
                    loading={busyKey === `cancel-${id}`}
                    disabled={busyKey === `cancel-${id}`}
                    onClick={() => onCancel(session)}
                    icon={XCircle}
                >
                    Cancel registration
                </Button>
            )}

            <Button
                variant={isBookmarked ? "secondary" : "outline"}
                size="sm"
                type="button"
                aria-pressed={isBookmarked}
                aria-label={isBookmarked ? `Remove bookmark for ${sessionTitle(session)}` : `Bookmark ${sessionTitle(session)}`}
                loading={busyKey === `bookmark-${id}`}
                disabled={busyKey === `bookmark-${id}`}
                onClick={() => onToggleBookmark(session)}
                className={isBookmarked ? "!border-royal !bg-lavender !text-royal" : ""}
            >
                <Bookmark className="h-3.5 w-3.5" fill={isBookmarked ? "currentColor" : "none"} aria-hidden="true" />
                {isBookmarked ? "Bookmarked" : "Bookmark"}
            </Button>

            {capacity !== null && !cancelled && (
                <span className={`text-xs ${remaining <= 0 ? "text-danger" : "text-slate-500"}`}>
                    {remaining <= 0 ? "No seats left" : `${remaining} seat${remaining === 1 ? "" : "s"} left`}
                </span>
            )}
        </div>
    );
};

export const AttendeeRegistrationsPanel = () => {
    const toast = useToast();
    const { refreshCounts } = useSocket();
    const expo = useAsync(() => http.get("/expo-registrations/my-registrations"), []);
    const session = useAsync(() => http.get("/session-registrations/my-registrations"), []);
    const [confirm, setConfirm] = useState(null);
    const [busy, setBusy] = useState("");

    const refreshAll = useCallback(async () => {
        await Promise.allSettled([expo.run(), session.run(), refreshCounts()]);
    }, [expo.run, session.run, refreshCounts]);

    useDataChanged(refreshAll);

    const askCancelExpo = (item) => {
        setConfirm({
            title: "Cancel expo registration",
            message: `Cancel your registration for "${item.expo?.title || "this expo"}"? Your registrations for all sessions in this expo will also be cancelled.`,
            confirmLabel: "Cancel registration",
            cancelLabel: "Keep registration",
            confirmVariant: "danger",
            onConfirm: async () => {
                setBusy(`expo-${item._id}`);
                try {
                    const response = await http.patch(`/expo-registrations/${item._id}/cancel`);
                    const cancelledSessions = Number(response?.cancelledSessions || 0);

                    toast.success(
                        cancelledSessions > 0
                            ? `Expo registration cancelled. ${cancelledSessions} session registration${cancelledSessions === 1 ? "" : "s"} ${cancelledSessions === 1 ? "was" : "were"} also cancelled.`
                            : "Expo registration cancelled."
                    );
                    setConfirm(null);
                    await refreshAll();
                    notifyDataChanged();
                } catch (err) {
                    toast.error(err.message);
                } finally {
                    setBusy("");
                }
            }
        });
    };

    const askCancelSession = (item) => {
        setConfirm({
            title: "Cancel session registration",
            message: `Cancel your registration for "${sessionTitle(item.session)}"?`,
            confirmLabel: "Cancel registration",
            onConfirm: async () => {
                setBusy(item._id);
                try {
                    await http.patch(`/session-registrations/${item._id}/cancel`);
                    toast.success("Session registration cancelled.");
                    setConfirm(null);
                    await refreshAll();
                    notifyDataChanged();
                } catch (err) {
                    toast.error(err.message);
                } finally {
                    setBusy("");
                }
            }
        });
    };

    if (expo.loading || session.loading) return <Loading label="Loading your registrations…" />;

    return (
        <>
            <PanelIntro
                title="My registrations"
                description="Expos and sessions you have registered for, backed by live database records."
                action={<Button as={Link} variant="primary" to="/expos" icon={Compass}>Find more expos</Button>}
            />

            <section className="card mb-5 overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-4">
                    <h3 className="font-bold text-heading">Expo registrations ({expo.data?.registrations?.length || 0})</h3>
                </div>
                {expo.error ? (
                    <ErrorState message={expo.error.message} onRetry={expo.run} />
                ) : expo.data?.registrations?.length === 0 ? (
                    <EmptyState title="No expo registrations yet" icon={TicketCheck} />
                ) : (
                    <ResponsiveTable headers={["Expo", "Venue", "Dates", "Status", "Actions"]}>
                        {(expo.data?.registrations || []).map((item) => (
                            <tr key={item._id}>
                                <td className="px-4 py-3 font-semibold text-slate-800">{item.expo?.title || "Expo"}</td>
                                <td className="px-4 py-3 text-slate-500">
                                    {item.expo?.venue || "—"}{item.expo?.city && `, ${item.expo.city}`}
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-500">
                                    {formatDate(item.expo?.startDate)} — {formatDate(item.expo?.endDate)}
                                </td>
                                <td className="px-4 py-3"><StatusBadge value={item.status} /></td>
                                <td className="px-4 py-3">
                                    <div className="flex flex-wrap gap-2">
                                        {item.expo?._id && (
                                            <Button as={Link} variant="secondary" size="sm" to={`/expos/${item.expo._id}`}>View</Button>
                                        )}
                                        {item.status === "Registered" && (
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                type="button"
                                                loading={busy === `expo-${item._id}`}
                                                disabled={busy === `expo-${item._id}`}
                                                onClick={() => askCancelExpo(item)}
                                            >
                                                Cancel
                                            </Button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </ResponsiveTable>
                )}
            </section>

            <section className="card overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-4">
                    <h3 className="font-bold text-heading">Session registrations ({session.data?.registrations?.length || 0})</h3>
                </div>
                {session.error ? (
                    <ErrorState message={session.error.message} onRetry={session.run} />
                ) : session.data?.registrations?.length === 0 ? (
                    <EmptyState title="No session registrations yet" icon={CalendarDays} />
                ) : (
                    <ResponsiveTable headers={["Session", "Expo", "When", "Location", "Status", "Actions"]} minWidth={820}>
                        {(session.data?.registrations || []).map((item) => {
                            const started = item.session?.startTime && new Date(item.session.startTime).getTime() <= Date.now();
                            return (
                                <tr key={item._id}>
                                    <td className="px-4 py-3 font-semibold text-slate-800">{item.session?.title || "Session"}</td>
                                    <td className="px-4 py-3 text-slate-500">{item.expo?.title || "—"}</td>
                                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(item.session?.startTime)}</td>
                                    <td className="px-4 py-3 text-slate-500">{item.session?.location || "—"}</td>
                                    <td className="px-4 py-3"><StatusBadge value={item.status} /></td>
                                    <td className="px-4 py-3">
                                        {item.status === "Registered" && !started && (
                                            <Button
                                                variant="danger-outline"
                                                size="sm"
                                                type="button"
                                                loading={busy === item._id}
                                                disabled={busy === item._id}
                                                onClick={() => askCancelSession(item)}
                                            >
                                                Cancel registration
                                            </Button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </ResponsiveTable>
                )}
            </section>

            <ConfirmDialog
                open={Boolean(confirm)}
                title={confirm?.title || ""}
                message={confirm?.message || ""}
                confirmLabel={confirm?.confirmLabel}
                cancelLabel={confirm?.cancelLabel}
                confirmVariant={confirm?.confirmVariant}
                busy={Boolean(busy)}
                onClose={() => !busy && setConfirm(null)}
                onConfirm={() => confirm?.onConfirm?.()}
            />
        </>
    );
};

export const AttendeeBookmarksPanel = () => {
    const toast = useToast();
    const { refreshCounts } = useSocket();
    const bookmarks = useAsync(() => http.get("/session-bookmarks/my-bookmarks"), []);
    const myRegs = useAsync(() => http.get("/session-registrations/my-registrations"), []);
    const expoRegs = useAsync(() => http.get("/expo-registrations/my-registrations"), []);
    const [busy, setBusy] = useState("");
    const [confirm, setConfirm] = useState(null);

    const refreshAll = useCallback(async () => {
        await Promise.allSettled([bookmarks.run(), myRegs.run(), expoRegs.run(), refreshCounts()]);
    }, [bookmarks.run, myRegs.run, expoRegs.run, refreshCounts]);

    useDataChanged(refreshAll);

    const registrationBySession = useMemo(() => {
        const map = new Map();
        (myRegs.data?.registrations || []).forEach((reg) => {
            const sid = toId(reg.session);
            if (sid) map.set(sid, reg);
        });
        return map;
    }, [myRegs.data]);

    const expoRegisteredIds = useMemo(() => {
        const set = new Set();
        (expoRegs.data?.registrations || []).forEach((reg) => {
            const id = toId(reg.expo);
            if (id) set.add(id);
        });
        return set;
    }, [expoRegs.data]);

    const remove = async (bookmarkId) => {
        const previous = bookmarks.data;
        setBusy(`remove-${bookmarkId}`);
        bookmarks.setData((current) => {
            if (!current?.bookmarks) return current;
            const nextBookmarks = current.bookmarks.filter((item) => item._id !== bookmarkId);
            return { ...current, bookmarks: nextBookmarks, totalBookmarks: nextBookmarks.length };
        });
        try {
            await http.delete(`/session-bookmarks/${bookmarkId}`);
            toast.success("Bookmark removed.");
            notifyDataChanged();
            await refreshAll();
        } catch (err) {
            bookmarks.setData(previous);
            toast.error(err.message);
        } finally {
            setBusy("");
        }
    };

    const doRegister = async (sessionId, force = false) => {
        setBusy(`register-${sessionId}`);
        try {
            await http.post(`/session-registrations/${sessionId}/register`, force ? { force: true } : {});
            toast.success("Registered for the session.");
            setConfirm(null);
            await refreshAll();
            notifyDataChanged();
        } catch (err) {
            if (err.code === "CONFLICT_OVERLAP" && !force) {
                setConfirm({
                    title: "Session time conflict",
                    message: `This session overlaps with ${overlapText(err.overlap)}. Register anyway?`,
                    confirmLabel: "Register anyway",
                    confirmVariant: "primary",
                    onConfirm: () => doRegister(sessionId, true)
                });
            } else {
                toast.error(err.message);
            }
        } finally {
            setBusy("");
        }
    };

    const askCancel = (reg) => {
        setConfirm({
            title: "Cancel session registration",
            message: `Cancel your registration for "${sessionTitle(reg.session)}"?`,
            confirmLabel: "Cancel registration",
            confirmVariant: "danger",
            onConfirm: async () => {
                setBusy(`cancel-${toId(reg.session)}`);
                try {
                    await http.patch(`/session-registrations/${reg._id}/cancel`);
                    toast.success("Session registration cancelled.");
                    setConfirm(null);
                    await refreshAll();
                    notifyDataChanged();
                } catch (err) {
                    toast.error(err.message);
                } finally {
                    setBusy("");
                }
            }
        });
    };

    if (bookmarks.loading || myRegs.loading) return <Loading label="Loading bookmarks…" />;

    return (
        <>
            <PanelIntro
                title="Bookmarks"
                description="Sessions you saved for later. Register directly from this list."
                action={<Button as={Link} variant="secondary" to="/dashboard?tab=explore" icon={Compass}>Explore sessions</Button>}
            />
            {bookmarks.error ? (
                <div className="card"><ErrorState message={bookmarks.error.message} onRetry={refreshAll} /></div>
            ) : bookmarks.data?.bookmarks?.length === 0 ? (
                <div className="card"><EmptyState title="No bookmarked sessions" icon={Bookmark} description="Use the bookmark button while exploring an expo agenda." action={<Button as={Link} variant="primary" to="/dashboard?tab=explore">Explore sessions</Button>} /></div>
            ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                    {bookmarks.data?.bookmarks?.map((item) => {
                        const s = item.session || {};
                        const sid = toId(s);
                        const reg = registrationBySession.get(sid);
                        const isRegistered = reg && reg.status !== "Cancelled";
                        const started = s.startTime && new Date(s.startTime).getTime() <= Date.now();
                        const cancelled = s.status === "Cancelled";
                        const expoTitle = s.expo?.title || "Expo";
                        const desc = sessionDescription(s);
                        return (
                            <div key={item._id} className="card p-5">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <h3 className="font-bold text-heading">{s.title || "Session"}</h3>
                                        <p className="mt-1 text-xs text-slate-500">{s.speaker?.fullName ? `Speaker: ${s.speaker.fullName}` : s.topic || "Session"}</p>
                                        {desc && <p className="mt-1 text-xs text-slate-500">{desc}</p>}
                                    </div>
                                    <StatusBadge value={isRegistered ? "Registered" : cancelled ? "Cancelled" : "Bookmarked"} />
                                </div>
                                <div className="mt-4 space-y-1.5 text-xs text-slate-500">
                                    <p className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5" /> {formatDateTime(s.startTime)} – {formatTime(s.endTime)}</p>
                                    <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /> {s.location || "Location TBA"}</p>
                                    <p className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5" /> {expoTitle}</p>
                                </div>
                                <div className="mt-5 flex flex-wrap gap-2">
                                    {isRegistered ? (
                                        <>
                                            <Button variant="secondary" size="sm" type="button" disabled icon={CheckCircle2} className="!border-success/30 !bg-success-soft !text-heading">Registered</Button>
                                            {!started && (
                                                <Button
                                                    variant="danger-outline"
                                                    size="sm"
                                                    type="button"
                                                    loading={busy === `cancel-${sid}`}
                                                    disabled={busy === `cancel-${sid}`}
                                                    onClick={() => askCancel(reg)}
                                                    icon={XCircle}
                                                >
                                                    Cancel registration
                                                </Button>
                                            )}
                                        </>
                                    ) : !expoRegisteredIds.has(toId(s.expo)) && !cancelled && !started ? (
                                        <Button
                                            as={Link}
                                            variant="secondary"
                                            size="sm"
                                            to={s.expo?._id ? `/expos/${s.expo._id}` : "/expos"}
                                            icon={TicketCheck}
                                        >
                                            Register for the expo first
                                        </Button>
                                    ) : (
                                        <Button
                                            variant="primary"
                                            size="sm"
                                            type="button"
                                            disabled={cancelled || started || busy === `register-${sid}`}
                                            loading={busy === `register-${sid}`}
                                            onClick={() => doRegister(sid)}
                                            icon={CalendarPlus}
                                        >
                                            {cancelled ? "Cancelled" : started ? "Session started" : "Register"}
                                        </Button>
                                    )}
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        type="button"
                                        loading={busy === `remove-${item._id}`}
                                        disabled={busy === `remove-${item._id}`}
                                        onClick={() => remove(item._id)}
                                        icon={Trash2}
                                    >
                                        Remove
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <ConfirmDialog
                open={Boolean(confirm)}
                title={confirm?.title || ""}
                message={confirm?.message || ""}
                confirmLabel={confirm?.confirmLabel}
                confirmVariant={confirm?.confirmVariant || "danger"}
                busy={busy.startsWith("cancel-") || busy.startsWith("register-")}
                onClose={() => !(busy.startsWith("cancel-") || busy.startsWith("register-")) && setConfirm(null)}
                onConfirm={() => confirm?.onConfirm?.()}
            />
        </>
    );
};

export const AttendeeExplorePanel = () => {
    const toast = useToast();
    const { refreshCounts } = useSocket();
    const expos = useAsync(() => http.get("/public/expos/upcoming?limit=20"), []);
    const mine = useAsync(async () => {
        const [registrations, bookmarks, expoRegs] = await Promise.all([
            http.get("/session-registrations/my-registrations"),
            http.get("/session-bookmarks/my-bookmarks"),
            http.get("/expo-registrations/my-registrations")
        ]);
        const bookmarkMap = new Map();
        (bookmarks.bookmarks || []).forEach((b) => {
            const sid = toId(b.session);
            if (sid) bookmarkMap.set(sid, b._id);
        });
        return {
            registered: new Set((registrations.registrations || []).map((item) => toId(item.session)).filter(Boolean)),
            bookmarkMap,
            expoRegistered: new Set((expoRegs.registrations || []).map((item) => toId(item.expo)).filter(Boolean))
        };
    }, []);

    const [selectedExpo, setSelectedExpo] = useState("");
    const [sessions, setSessions] = useState({});
    const [loadingSessions, setLoadingSessions] = useState("");
    const [busy, setBusy] = useState("");
    const [confirm, setConfirm] = useState(null);

    const fetchSessions = useCallback(async (expoId) => {
        if (!expoId) return;
        setLoadingSessions(expoId);
        try {
            const response = await http.get(`/sessions/expo/${expoId}`);
            setSessions((current) => ({ ...current, [expoId]: response.sessions || [] }));
        } catch (err) {
            toast.error(err.message);
        } finally {
            setLoadingSessions("");
        }
    }, [toast]);

    const refreshAll = useCallback(async () => {
        const requests = [mine.run(), refreshCounts()];

        if (selectedExpo) {
            requests.push(fetchSessions(selectedExpo));
        }

        await Promise.allSettled(requests);
    }, [mine.run, refreshCounts, fetchSessions, selectedExpo]);

    useDataChanged(refreshAll);

    const registeredIds = mine.data?.registered || new Set();
    const bookmarkMap = mine.data?.bookmarkMap || new Map();
    const expoRegisteredIds = mine.data?.expoRegistered || new Set();

    const loadSessions = async (expoId) => {
        setSelectedExpo(expoId);
        if (sessions[expoId]) return;
        await fetchSessions(expoId);
    };

    useExpoLiveUpdates(selectedExpo, {
        onSessionChanged: () => fetchSessions(selectedExpo)
    });

    const doRegister = async (session, force = false) => {
        const sessionId = toId(session);
        setBusy(`register-${sessionId}`);
        try {
            await http.post(`/session-registrations/${sessionId}/register`, force ? { force: true } : {});
            toast.success("Registered for the session.");
            setConfirm(null);
            await refreshAll();
            notifyDataChanged();
        } catch (err) {
            if (err.code === "CONFLICT_OVERLAP" && !force) {
                setConfirm({
                    title: "Session time conflict",
                    message: `This session overlaps with ${overlapText(err.overlap)}. Register anyway?`,
                    confirmLabel: "Register anyway",
                    confirmVariant: "primary",
                    onConfirm: () => doRegister(session, true)
                });
            } else {
                toast.error(err.message);
            }
        } finally {
            setBusy("");
        }
    };

    const askCancel = (session) => {
        const sessionId = toId(session);
        setConfirm({
            title: "Cancel session registration",
            message: `Cancel your registration for "${sessionTitle(session)}"?`,
            confirmLabel: "Cancel registration",
            confirmVariant: "danger",
            onConfirm: async () => {
                setBusy(`cancel-${sessionId}`);
                try {
                    await http.patch(`/session-registrations/session/${sessionId}/cancel`);
                    toast.success("Session registration cancelled.");
                    setConfirm(null);
                    await refreshAll();
                    notifyDataChanged();
                } catch (err) {
                    toast.error(err.message);
                } finally {
                    setBusy("");
                }
            }
        });
    };

    const toggleBookmark = async (session) => {
        const sessionId = toId(session);
        const bookmarkId = bookmarkMap.get(sessionId);
        setBusy(`bookmark-${sessionId}`);
        const previous = mine.data;
        mine.setData((current) => {
            if (!current) return current;
            const nextMap = new Map(current.bookmarkMap || []);
            if (bookmarkId) nextMap.delete(sessionId);
            else nextMap.set(sessionId, "optimistic");
            return { ...current, bookmarkMap: nextMap };
        });
        try {
            if (bookmarkId) {
                await http.delete(`/session-bookmarks/${bookmarkId}`);
                toast.success("Bookmark removed.");
            } else {
                await http.post(`/session-bookmarks/${sessionId}`);
                toast.success("Session bookmarked.");
            }
            notifyDataChanged();
            await refreshAll();
        } catch (err) {
            mine.setData(previous);
            toast.error(err.message);
        } finally {
            setBusy("");
        }
    };

    const selected = useMemo(
        () => (expos.data?.expos || []).find((expo) => expo._id === selectedExpo),
        [expos.data, selectedExpo]
    );

    if (expos.loading) return <Loading label="Finding upcoming expos…" />;

    return (
        <>
            <PanelIntro
                title="Explore expos"
                description="Browse published upcoming expos, view agendas and join sessions in real time."
            />
            {expos.error ? (
                <div className="card"><ErrorState message={expos.error.message} onRetry={expos.run} /></div>
            ) : expos.data?.expos?.length === 0 ? (
                <div className="card"><EmptyState title="No upcoming expos yet" icon={Compass} description="Check back soon for newly published events." /></div>
            ) : (
                <div className="grid gap-5 lg:grid-cols-3">
                    <div className="card max-h-[720px] overflow-y-auto lg:col-span-1">
                        <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-heading">
                            Upcoming expos ({expos.data.expos.length})
                        </div>
                        <div className="divide-y divide-line">
                            {expos.data.expos.map((expo) => (
                                <Button key={expo._id} variant="bare" type="button" onClick={() => loadSessions(expo._id)} className={`!flex-col !items-stretch !justify-start !gap-0 !rounded-none w-full !px-4 !py-3 text-left transition hover:bg-steel-100 ${selectedExpo === expo._id ? "bg-steel-100" : ""}`}>
                                    <p className="text-sm font-semibold text-slate-800">{expo.title}</p>
                                    <p className="mt-0.5 text-xs text-slate-500">{formatDate(expo.startDate)} · {expo.city}</p>
                                </Button>
                            ))}
                        </div>
                    </div>

                    <div className="card lg:col-span-2">
                        {!selected ? (
                            <EmptyState title="Select an expo" description="Choose an expo to see its agenda and available actions." icon={CalendarDays} />
                        ) : (
                            <>
                                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
                                    <div>
                                        <h3 className="text-lg font-bold text-heading">{selected.title}</h3>
                                        <p className="mt-1 text-sm text-slate-500">{selected.venue}, {selected.city} · {formatDate(selected.startDate)}</p>
                                    </div>
                                    <Button as={Link} variant="secondary" size="sm" to={`/expos/${selected._id}`} iconPosition="right" icon={ExternalLink}>
                                        Full details</Button>
                                </div>

                                {loadingSessions === selectedExpo ? (
                                    <Loading label="Loading sessions…" />
                                ) : (sessions[selectedExpo] || []).length === 0 ? (
                                    <EmptyState title="No sessions scheduled yet" icon={CalendarDays} />
                                ) : (
                                    <div className="divide-y divide-line">
                                        {(sessions[selectedExpo] || []).map((session) => {
                                            const sid = toId(session);
                                            const isRegistered = registeredIds.has(sid);
                                            const isBookmarked = bookmarkMap.has(sid);
                                            const isExpoRegistered = expoRegisteredIds.has(toId(selected._id));
                                            const desc = sessionDescription(session);

                                            return (
                                                <div key={session._id} className="p-5">
                                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                                        <div className="min-w-0">
                                                            <h4 className="font-bold text-heading">{session.title}</h4>
                                                            <p className="mt-1 text-xs text-slate-500">{session.speaker?.fullName ? `Speaker: ${session.speaker.fullName}` : session.topic || "Session"}</p>
                                                            {desc && <p className="mt-1 text-xs text-slate-500">{desc}</p>}
                                                        </div>
                                                        <StatusBadge value={session.status} />
                                                    </div>
                                                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                                                        <span className="flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> {formatDateTime(session.startTime)} – {formatTime(session.endTime)}</span>
                                                        <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {session.location || "TBA"}</span>
                                                    </div>
                                                    <SessionActionButtons
                                                        session={session}
                                                        expoId={selected._id}
                                                        isRegistered={isRegistered}
                                                        isBookmarked={isBookmarked}
                                                        isExpoRegistered={isExpoRegistered}
                                                        busyKey={busy}
                                                        onRegister={doRegister}
                                                        onCancel={askCancel}
                                                        onToggleBookmark={toggleBookmark}
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={Boolean(confirm)}
                title={confirm?.title || ""}
                message={confirm?.message || ""}
                confirmLabel={confirm?.confirmLabel}
                confirmVariant={confirm?.confirmVariant || "danger"}
                busy={busy.startsWith("cancel-") || busy.startsWith("register-")}
                onClose={() => !(busy.startsWith("cancel-") || busy.startsWith("register-")) && setConfirm(null)}
                onConfirm={() => confirm?.onConfirm?.()}
            />
        </>
    );
};

export const AttendeeFeedbackPanel = () => {
    const toast = useToast();
    const { data } = useAsync(() => http.get("/public/expos/upcoming?limit=20"), []);
    const [form, setForm] = useState({ rating: 5, comment: "", expo: "" });
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    const submit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        try {
            await http.post("/feedback", {
                rating: Number(form.rating),
                comment: form.comment.trim(),
                expo: form.expo || undefined
            });
            setSubmitted(true);
            setForm({ rating: 5, comment: "", expo: "" });
            toast.success("Thank you for the feedback!");
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <PanelIntro title="Give feedback" description="Share your experience. Ratings feed the live platform statistics." />
            <div className="grid gap-5 lg:grid-cols-3">
                <form onSubmit={submit} className="card p-6 lg:col-span-2">
                    {submitted && (
                        <div className="mb-5 flex items-center gap-2 rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-heading">
                            <CheckCircle2 className="h-4 w-4" /> Your feedback was recorded.
                        </div>
                    )}
                    <Field label="Rating">
                        <div className="flex gap-2">
                            {[1, 2, 3, 4, 5].map((value) => (
                                <Button key={value} variant="bare" size="bare" type="button" onClick={() => setForm({ ...form, rating: value })} className={`!flex !h-11 !w-11 !rounded-xl !border !p-0 transition ${form.rating >= value ? "border-warning bg-warning-soft text-heading" : "border-line text-slate-500 hover:border-warning/40"}`} aria-label={`${value} stars`}>
                                    <Star className="h-5 w-5" fill={form.rating >= value ? "currentColor" : "none"} />
                                </Button>
                            ))}
                        </div>
                    </Field>
                    <div className="mt-5">
                        <Field label="Related expo">
                            <select className="input" value={form.expo} onChange={(event) => setForm({ ...form, expo: event.target.value })}>
                                <option value="">Overall experience</option>
                                {(data?.expos || []).map((expo) => (
                                    <option key={expo._id} value={expo._id}>{expo.title}</option>
                                ))}
                            </select>
                        </Field>
                    </div>
                    <div className="mt-5">
                        <Field label="Your comment" required>
                            <textarea
                                className="input min-h-36 resize-y"
                                required
                                placeholder="What did you enjoy? What could be improved?"
                                value={form.comment}
                                onChange={(event) => setForm({ ...form, comment: event.target.value })}
                            />
                        </Field>
                    </div>
                    <Button variant="primary" className="mt-5" type="submit" disabled={submitting} icon={Send}>{submitting ? "Submitting…" : "Submit feedback"}
                    </Button>
                </form>

                <div className="card h-fit p-6">
                    <h3 className="font-bold text-heading">Why feedback matters</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-500">
                        Administrators review every submission and the average rating appears in
                        the platform statistics shown on the public home page.
                    </p>
                    <ul className="mt-5 space-y-3 text-sm text-slate-600">
                        {["Real reviews from attendees", "Moderated by administrators", "Included in analytics dashboards"].map((item) => (
                            <li key={item} className="flex items-start gap-2">
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-royal" /> {item}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </>
    );
};
