import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays } from "lucide-react";

import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import { useExpoLiveUpdates } from "../../../../hooks/useExpoLiveUpdates";
import { useToast } from "../../../../context/ToastContext";
import Button from "../../../../components/Button";
import { ErrorState, Modal } from "../../../../components/Ui";
import { toLocalInput } from "../../../../utils/format";
import { useDebouncedValue } from "../venue/venueUtils";
import { VenueEmpty } from "../venue/VenuePrimitives";
import AgendaTab from "./AgendaTab";
import SessionFormModal from "./SessionFormModal";
import SessionsHeader from "./SessionsHeader";
import SessionsKpis from "./SessionsKpis";
import SessionsTabs from "./SessionsTabs";
import SessionsTab from "./SessionsTab";
import SpeakerFormModal, {
    expertiseToInput,
    inputToExpertise
} from "./SpeakerFormModal";
import SpeakersTab from "./SpeakersTab";
import {
    SESSION_VIEWS,
    emptySessionFilters,
    filterSessions,
    filterSpeakers,
    findOverlapMap,
    groupSessionsByDay,
    registeredOf,
    sessionDateOptions,
    sessionLocationOptions,
    sessionStatusCounts,
    slicePage,
    sortSessions,
    speakerIdOf,
    speakerSessionMap,
    speakerStatusCounts
} from "./sessionUtils";

const emptySpeakerForm = () => ({
    fullName: "",
    designation: "",
    organization: "",
    email: "",
    bio: "",
    expertise: "",
    status: "Active"
});

const emptySessionForm = (speakerId = "") => ({
    title: "",
    description: "",
    topic: "",
    speaker: speakerId,
    location: "",
    startTime: "",
    endTime: "",
    capacity: 50,
    status: "Scheduled"
});

const speakerToForm = (speaker) => ({
    fullName: speaker?.fullName || "",
    designation: speaker?.designation || "",
    organization: speaker?.organization || "",
    email: "",
    bio: speaker?.bio || "",
    expertise: expertiseToInput(speaker?.expertise),
    status: speaker?.status || "Active"
});

const sessionToForm = (session) => ({
    title: session?.title || "",
    description: session?.description || "",
    topic: session?.topic || "",
    speaker: speakerIdOf(session),
    location: session?.location || "",
    startTime: toLocalInput(session?.startTime),
    endTime: toLocalInput(session?.endTime),
    capacity: session?.capacity ?? 1,
    status: session?.status || "Scheduled"
});

const snapshot = (value) => JSON.parse(JSON.stringify(value));

const text = (value) => String(value ?? "").trim();

const validateSpeaker = (form, mode) => {
    const errors = {};
    const name = text(form.fullName);

    if (!name) errors.fullName = "Enter the speaker's full name.";
    else if (name.length < 3) errors.fullName = "Use at least 3 characters.";

    if (!text(form.designation)) {
        errors.designation = "Enter a designation.";
    }

    const email = text(form.email);
    if (mode === "create" && !email) {
        errors.email = "Enter an email address.";
    } else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.email = "Enter a valid email address.";
    }

    return errors;
};

const startOfDay = (value) => {
    const date = new Date(value);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const endOfDay = (value) => {
    const date = new Date(value);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
};

const validateSession = (
    form,
    mode,
    activeSpeakers,
    registeredCount,
    originalSpeaker = "",
    expo = null
) => {
    const errors = {};
    const title = text(form.title);
    const speakerId = text(form.speaker);

    if (!title) errors.title = "Enter a session title.";
    else if (title.length < 3) errors.title = "Use at least 3 characters.";

    if (!speakerId) {
        errors.speaker = "Choose a speaker for this session.";
    } else if (
        !activeSpeakers.some((speaker) => speaker._id === speakerId) &&
        !(mode === "edit" && speakerId === text(originalSpeaker))
    ) {
        errors.speaker = "Choose an active speaker.";
    }

    if (!text(form.location)) {
        errors.location = "Enter a hall or location.";
    }

    if (!form.startTime) errors.startTime = "Choose a start time.";
    if (!form.endTime) errors.endTime = "Choose an end time.";

    if (form.startTime && form.endTime) {
        const start = new Date(form.startTime).getTime();
        const end = new Date(form.endTime).getTime();

        if (Number.isNaN(start) || Number.isNaN(end)) {
            errors.endTime = "Enter valid start and end times.";
        } else if (end <= start) {
            errors.endTime = "End time must be after the start time.";
        } else if (expo?.startDate && expo?.endDate) {
            const expoStart = startOfDay(expo.startDate).getTime();
            const expoEnd = endOfDay(expo.endDate).getTime();
            if (start < expoStart || end > expoEnd) {
                const from = startOfDay(expo.startDate).toLocaleDateString();
                const to = endOfDay(expo.endDate).toLocaleDateString();
                errors.startTime = `Session must be scheduled within the expo dates (${from} to ${to}).`;
            }
        }
    }

    if (!text(form.description)) {
        errors.description = "Add a short session description.";
    }

    const capacity = Number(form.capacity);
    if (!Number.isFinite(capacity) || capacity < 1) {
        errors.capacity = "Capacity must be at least 1.";
    } else if (mode === "edit" && capacity < registeredCount) {
        errors.capacity = `Capacity cannot be lower than the ${registeredCount} current registration(s).`;
    }

    return errors;
};

const firstError = (errors) => Object.keys(errors)[0] || "";

const SessionsWorkspace = () => {
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();

    const [expoId, setExpoId] = useState(
        () => searchParams.get("expo") || ""
    );
    const [sessionFilters, setSessionFilters] = useState(emptySessionFilters);
    const [speakerFilters, setSpeakerFilters] = useState({
        search: "",
        status: ""
    });
    const [agendaDay, setAgendaDay] = useState("all");
    const [speakerModal, setSpeakerModal] = useState(null);
    const [sessionModal, setSessionModal] = useState(null);
    const [formErrors, setFormErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [confirmDialog, setConfirmDialog] = useState(null);
    const [confirming, setConfirming] = useState(false);

    const requestedView = searchParams.get("view");
    const view = SESSION_VIEWS.includes(requestedView)
        ? requestedView
        : "agenda";

    const exposQuery = useAsync(() => http.get("/expos/my-expos"), []);
    const expos = exposQuery.data?.expos || [];
    const expoParam = searchParams.get("expo") || "";

    const dataQuery = useAsync(async () => {
        if (!expoId) return { expoId: "", speakers: [], sessions: [] };

        const [speakerData, sessionData] = await Promise.all([
            http.get(`/speakers/expo/${expoId}`),
            http.get(`/sessions/expo/${expoId}`)
        ]);

        return {
            expoId,
            speakers: speakerData.speakers || [],
            sessions: sessionData.sessions || []
        };
    }, [expoId]);

    useExpoLiveUpdates(expoId || undefined, {
        onSessionChanged: () => {
            dataQuery.run().catch(() => {});
        }
    });

    /* Keep the selected expo valid and reflected in the URL. */
    useEffect(() => {
        if (!exposQuery.data) return;

        if (expos.length === 0) {
            if (expoId) setExpoId("");
            if (expoParam) {
                setSearchParams(
                    (previous) => {
                        const params = new URLSearchParams(previous);
                        params.set("tab", "sessions");
                        params.delete("expo");
                        return params;
                    },
                    { replace: true }
                );
            }
            return;
        }

        const known = (id) =>
            Boolean(id) && expos.some((expo) => expo._id === id);
        const next = known(expoParam)
            ? expoParam
            : known(expoId)
              ? expoId
              : expos[0]._id;

        if (next !== expoId) {
            setExpoId(next);
            setSessionFilters(emptySessionFilters());
            setSpeakerFilters({ search: "", status: "" });
            setAgendaDay("all");
        }

        if (next !== expoParam) {
            setSearchParams(
                (previous) => {
                    const params = new URLSearchParams(previous);
                    params.set("tab", "sessions");
                    if (next) params.set("expo", next);
                    else params.delete("expo");
                    return params;
                },
                { replace: true }
            );
        }
    }, [
        exposQuery.data,
        expos,
        expoId,
        expoParam,
        setSearchParams
    ]);

    const dataReady = Boolean(expoId) && dataQuery.data?.expoId === expoId;
    const speakers = dataReady ? dataQuery.data.speakers : [];
    const sessions = dataReady ? dataQuery.data.sessions : [];
    const loading =
        Boolean(expoId) && (dataQuery.loading || !dataReady);
    const kpiLoading =
        exposQuery.loading ||
        loading ||
        (!expoId && expos.length > 0);

    const activeSpeakers = useMemo(
        () => speakers.filter((speaker) => speaker.status === "Active"),
        [speakers]
    );

    const speakerCounts = useMemo(
        () => speakerStatusCounts(speakers),
        [speakers]
    );
    const statusCounts = useMemo(
        () => sessionStatusCounts(sessions),
        [sessions]
    );
    const groups = useMemo(() => groupSessionsByDay(sessions), [sessions]);
    const overlapMap = useMemo(() => findOverlapMap(sessions), [sessions]);
    const linkedSessionMap = useMemo(
        () => speakerSessionMap(sessions),
        [sessions]
    );
    const locationOptions = useMemo(
        () => sessionLocationOptions(sessions),
        [sessions]
    );
    const dateOptions = useMemo(
        () => sessionDateOptions(sessions),
        [sessions]
    );

    const debouncedSessionSearch = useDebouncedValue(sessionFilters.search);
    const debouncedSpeakerSearch = useDebouncedValue(speakerFilters.search);

    const filteredSessions = useMemo(
        () =>
            filterSessions(sessions, {
                ...sessionFilters,
                search: debouncedSessionSearch
            }),
        [
            sessions,
            sessionFilters.status,
            sessionFilters.location,
            sessionFilters.date,
            debouncedSessionSearch
        ]
    );

    const sortedSessions = useMemo(
        () =>
            sortSessions(
                filteredSessions,
                sessionFilters.sortBy,
                sessionFilters.order
            ),
        [filteredSessions, sessionFilters.sortBy, sessionFilters.order]
    );

    const { items: pageSessions, pagination } = useMemo(
        () =>
            slicePage(sortedSessions, sessionFilters.page, sessionFilters.limit),
        [sortedSessions, sessionFilters.page, sessionFilters.limit]
    );

    const filteredSpeakers = useMemo(
        () =>
            filterSpeakers(speakers, {
                ...speakerFilters,
                search: debouncedSpeakerSearch
            }),
        [speakers, speakerFilters.status, debouncedSpeakerSearch]
    );

    const updateView = useCallback(
        (nextView) => {
            if (!SESSION_VIEWS.includes(nextView)) return;

            setSearchParams(
                (previous) => {
                    const params = new URLSearchParams(previous);
                    params.set("tab", "sessions");
                    params.set("view", nextView);
                    return params;
                },
                { replace: false }
            );
        },
        [setSearchParams]
    );

    const changeExpo = useCallback(
        (nextExpoId) => {
            if (!nextExpoId || nextExpoId === expoId) return;

            setSessionFilters(emptySessionFilters());
            setSpeakerFilters({ search: "", status: "" });
            setAgendaDay("all");

            setSearchParams(
                (previous) => {
                    const params = new URLSearchParams(previous);
                    params.set("tab", "sessions");
                    params.set("expo", nextExpoId);
                    return params;
                },
                { replace: false }
            );
        },
        [expoId, setSearchParams]
    );

    const updateSessionFilters = (patch) => {
        setSessionFilters((current) => ({
            ...current,
            ...patch,
            page: patch.page === undefined ? 1 : patch.page
        }));
    };

    const toggleSessionSort = (field) => {
        setSessionFilters((current) => ({
            ...current,
            sortBy: field,
            order:
                current.sortBy === field && current.order === "asc"
                    ? "desc"
                    : "asc",
            page: 1
        }));
    };

    const updateSpeakerFilters = (patch) => {
        setSpeakerFilters((current) => ({ ...current, ...patch }));
    };

    const closeSpeakerModal = () => {
        if (saving) return;
        setSpeakerModal(null);
        setFormErrors({});
    };

    const closeSessionModal = () => {
        if (saving) return;
        setSessionModal(null);
        setFormErrors({});
    };

    const openAddSpeaker = () => {
        if (!expoId) return;
        const form = emptySpeakerForm();
        setFormErrors({});
        setSpeakerModal({
            mode: "create",
            id: "",
            form,
            original: snapshot(form)
        });
    };

    const openEditSpeaker = (speaker) => {
        const form = speakerToForm(speaker);
        setFormErrors({});
        setSpeakerModal({
            mode: "edit",
            id: speaker._id,
            form,
            original: snapshot(form)
        });
    };

    const openAddSession = () => {
        if (!expoId) return;

        if (!activeSpeakers.length) {
            toast.error("Add an active speaker before scheduling a session.");
            return;
        }

        const form = emptySessionForm(activeSpeakers[0]._id);
        setFormErrors({});
        setSessionModal({
            mode: "create",
            id: "",
            form,
            original: snapshot(form),
            registeredCount: 0
        });
    };

    const openEditSession = (session) => {
        const form = sessionToForm(session);
        setFormErrors({});
        setSessionModal({
            mode: "edit",
            id: session._id,
            form,
            original: snapshot(form),
            registeredCount: registeredOf(session)
        });
    };

    const openDuplicateSession = (session) => {
        const form = {
            ...sessionToForm(session),
            title: `${text(session.title) || "Untitled session"} (copy)`
        };
        setFormErrors({});
        setSessionModal({
            mode: "duplicate",
            id: "",
            form,
            original: snapshot(form),
            registeredCount: 0
        });
    };

    const setSpeakerField = (field, value) => {
        setSpeakerModal((current) =>
            current
                ? { ...current, form: { ...current.form, [field]: value } }
                : current
        );
    };

    const setSessionField = (field, value) => {
        setSessionModal((current) =>
            current
                ? { ...current, form: { ...current.form, [field]: value } }
                : current
        );
    };

    const applySessionServerError = (error) => {
        const message = String(error?.message || "");
        const lower = message.toLowerCase();
        const mapped = {};

        if (lower.includes("capacity")) mapped.capacity = message;
        else if (lower.includes("speaker")) mapped.speaker = message;
        else if (lower.includes("description")) mapped.description = message;
        else if (lower.includes("title")) mapped.title = message;
        else if (lower.includes("time") || lower.includes("timing")) {
            mapped.endTime = message;
        }

        if (firstError(mapped)) {
            setFormErrors(mapped);
            return;
        }

        toast.error(message || "The session could not be saved.");
    };

    const applySpeakerServerError = (error) => {
        const message = String(error?.message || "");
        const lower = message.toLowerCase();
        const mapped = {};

        if (lower.includes("email")) mapped.email = message;
        else if (lower.includes("name")) mapped.fullName = message;
        else if (lower.includes("designation")) {
            mapped.designation = message;
        }

        if (firstError(mapped)) {
            setFormErrors(mapped);
            return;
        }

        toast.error(message || "The speaker could not be saved.");
    };

    const submitSpeaker = async (event) => {
        event.preventDefault();
        if (!speakerModal || saving) return;

        const errors = validateSpeaker(speakerModal.form, speakerModal.mode);
        setFormErrors(errors);
        if (firstError(errors)) return;

        setSaving(true);
        try {
            const form = speakerModal.form;
            const payload = {
                fullName: text(form.fullName),
                designation: text(form.designation),
                organization: text(form.organization),
                bio: text(form.bio),
                expertise: inputToExpertise(form.expertise)
            };

            if (speakerModal.mode === "edit") {
                const email = text(form.email);
                if (email) payload.email = email;
                payload.status = form.status || "Active";
                await http.put(`/speakers/${speakerModal.id}`, payload);
                toast.success("Speaker updated.");
            } else {
                await http.post("/speakers", {
                    ...payload,
                    expo: expoId,
                    email: text(form.email)
                });
                toast.success("Speaker added.");
            }

            setSpeakerModal(null);
            setFormErrors({});
            dataQuery.run().catch(() => {});
        } catch (error) {
            applySpeakerServerError(error);
        } finally {
            setSaving(false);
        }
    };

    const submitSession = async (event) => {
        event.preventDefault();
        if (!sessionModal || saving) return;

        const errors = validateSession(
            sessionModal.form,
            sessionModal.mode,
            activeSpeakers,
            sessionModal.registeredCount,
            sessionModal.original?.speaker,
            expos.find((item) => item._id === expoId)
        );
        setFormErrors(errors);
        if (firstError(errors)) return;

        setSaving(true);
        try {
            const form = sessionModal.form;
            const title = text(form.title);
            const payload = {
                title,
                description: text(form.description),
                topic: text(form.topic) || title,
                location: text(form.location),
                startTime: form.startTime,
                endTime: form.endTime,
                capacity: Number(form.capacity)
            };

            if (sessionModal.mode === "edit") {
                if (text(form.speaker) !== text(sessionModal.original.speaker)) {
                    payload.speaker = text(form.speaker);
                }
                payload.status = form.status || "Scheduled";
                await http.put(`/sessions/${sessionModal.id}`, payload);
                toast.success("Session updated.");
            } else {
                await http.post("/sessions", {
                    ...payload,
                    expo: expoId,
                    speaker: text(form.speaker)
                });
                toast.success(
                    sessionModal.mode === "duplicate"
                        ? "Session duplicated."
                        : "Session created."
                );
            }

            setSessionModal(null);
            setFormErrors({});
            dataQuery.run().catch(() => {});
        } catch (error) {
            applySessionServerError(error);
        } finally {
            setSaving(false);
        }
    };

    const requestDeleteSession = (session) => {
        const registrations = registeredOf(session);
        setConfirmDialog({
            title: "Delete session",
            message: `Delete "${session.title || "this session"}"?${
                registrations > 0
                    ? ` It has ${registrations} active ${
                          registrations === 1 ? "registration" : "registrations"
                      }, which will be removed from the agenda view.`
                    : ""
            } This cannot be undone.`,
            confirmLabel: "Delete session",
            danger: true,
            onConfirm: async () => {
                await http.delete(`/sessions/${session._id}`);
                toast.success("Session deleted.");
                dataQuery.run().catch(() => {});
            }
        });
    };

    const requestDeleteSpeaker = (speaker) => {
        const linked =
            linkedSessionMap.get(String(speaker._id)) || [];
        setConfirmDialog({
            title: "Delete speaker",
            message: `Delete "${speaker.fullName || "this speaker"}"?${
                linked.length > 0
                    ? ` They are linked to ${linked.length} ${
                          linked.length === 1 ? "session" : "sessions"
                      }; those sessions will show no speaker until reassigned.`
                    : ""
            } This cannot be undone.`,
            confirmLabel: "Delete speaker",
            danger: true,
            onConfirm: async () => {
                await http.delete(`/speakers/${speaker._id}`);
                toast.success("Speaker deleted.");
                dataQuery.run().catch(() => {});
            }
        });
    };

    const requestCancelSession = (session) => {
        setConfirmDialog({
            title: "Cancel session",
            message: `Cancel "${session.title || "this session"}"? Registered attendees will be notified and the session will stay visible as cancelled.`,
            confirmLabel: "Cancel session",
            onConfirm: async () => {
                await http.put(`/sessions/${session._id}`, {
                    status: "Cancelled"
                });
                toast.success("Session cancelled.");
                dataQuery.run().catch(() => {});
            }
        });
    };

    const runConfirm = async () => {
        if (!confirmDialog || confirming) return;

        setConfirming(true);
        try {
            await confirmDialog.onConfirm();
            setConfirmDialog(null);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setConfirming(false);
        }
    };

    const showSpeakerSessions = (speaker) => {
        setSessionFilters({
            ...emptySessionFilters(),
            search: speaker?.fullName || ""
        });
        updateView("sessions");
    };

    const showExpoPicker = !expoId && expos.length === 0 && !exposQuery.loading;

    return (
        <>
            <SessionsHeader
                expos={expos}
                expoId={expoId}
                onExpoChange={changeExpo}
                exposLoading={exposQuery.loading}
                exposError={exposQuery.error}
                speakersLoading={loading}
                canAddSpeaker={Boolean(expoId)}
                canAddSession={Boolean(expoId) && activeSpeakers.length > 0}
                onAddSpeaker={openAddSpeaker}
                onAddSession={openAddSession}
            />

            <SessionsKpis
                sessions={sessions}
                speakers={speakers}
                loading={kpiLoading}
            />

            <div className="mt-6">
                <SessionsTabs
                    active={view}
                    onChange={updateView}
                    counts={{
                        agenda: sessions.length,
                        sessions: sessions.length,
                        speakers: speakers.length
                    }}
                />
            </div>

            <div
                id={`sessions-panel-${view}`}
                role="tabpanel"
                aria-labelledby={`sessions-tab-${view}`}
                className="mt-4"
            >
                {!expos.length && exposQuery.error ? (
                    <div className="card">
                        <ErrorState
                            message={exposQuery.error.message}
                            onRetry={() => exposQuery.run().catch(() => {})}
                        />
                    </div>
                ) : showExpoPicker ? (
                    <VenueEmpty
                        icon={CalendarDays}
                        title="No expos yet"
                        description="Create an expo first, then add speakers and build its agenda."
                    />
                ) : !expoId ? (
                    <VenueEmpty
                        icon={CalendarDays}
                        title="Select an expo"
                        description="Choose an expo above to manage its speakers and sessions."
                    />
                ) : dataQuery.error ? (
                    <div className="card">
                        <ErrorState
                            message={dataQuery.error.message}
                            onRetry={() =>
                                dataQuery.run().catch(() => {})
                            }
                        />
                    </div>
                ) : view === "agenda" ? (
                    <AgendaTab
                        groups={groups}
                        sessionsCount={sessions.length}
                        loading={loading}
                        agendaDay={agendaDay}
                        onAgendaDayChange={setAgendaDay}
                        overlapMap={overlapMap}
                        canAddSession={activeSpeakers.length > 0}
                        canAddSpeaker={Boolean(expoId)}
                        onAddSession={openAddSession}
                        onAddSpeaker={openAddSpeaker}
                        onEdit={openEditSession}
                        onDuplicate={openDuplicateSession}
                        onCancel={requestCancelSession}
                        onDelete={requestDeleteSession}
                    />
                ) : view === "sessions" ? (
                    <SessionsTab
                        sessions={pageSessions}
                        totalSessions={sessions.length}
                        loading={loading}
                        filters={sessionFilters}
                        onFilterChange={updateSessionFilters}
                        onSort={toggleSessionSort}
                        onLimit={(limit) =>
                            updateSessionFilters({ limit, page: 1 })
                        }
                        onPage={(page) => updateSessionFilters({ page })}
                        pagination={pagination}
                        counts={statusCounts}
                        locationOptions={locationOptions}
                        dateOptions={dateOptions}
                        canAddSession={activeSpeakers.length > 0}
                        canAddSpeaker={Boolean(expoId)}
                        onAddSession={openAddSession}
                        onAddSpeaker={openAddSpeaker}
                        onEdit={openEditSession}
                        onDuplicate={openDuplicateSession}
                        onCancel={requestCancelSession}
                        onDelete={requestDeleteSession}
                    />
                ) : (
                    <SpeakersTab
                        speakers={filteredSpeakers}
                        totalSpeakers={speakers.length}
                        loading={loading}
                        filters={speakerFilters}
                        onFilterChange={updateSpeakerFilters}
                        counts={speakerCounts}
                        linkedSessionMap={linkedSessionMap}
                        canAddSpeaker={Boolean(expoId)}
                        onAddSpeaker={openAddSpeaker}
                        onEdit={openEditSpeaker}
                        onDelete={requestDeleteSpeaker}
                        onViewSessions={showSpeakerSessions}
                    />
                )}
            </div>

            <SpeakerFormModal
                open={Boolean(speakerModal)}
                mode={speakerModal?.mode || "create"}
                form={speakerModal?.form}
                errors={formErrors}
                saving={saving}
                onChange={setSpeakerField}
                onClose={closeSpeakerModal}
                onSubmit={submitSpeaker}
            />

            <SessionFormModal
                open={Boolean(sessionModal)}
                mode={sessionModal?.mode || "create"}
                form={sessionModal?.form}
                errors={formErrors}
                speakers={speakers}
                registeredCount={sessionModal?.registeredCount || 0}
                saving={saving}
                onChange={setSessionField}
                onClose={closeSessionModal}
                onSubmit={submitSession}
            />

            <Modal
                open={Boolean(confirmDialog)}
                onClose={() => {
                    if (!confirming) setConfirmDialog(null);
                }}
                title={confirmDialog?.title || "Confirm action"}
                size="sm"
                busy={confirming}
                footer={
                    <Button
                        variant={
                            confirmDialog?.danger ? "danger" : "primary"
                        }
                        loading={confirming}
                        disabled={confirming}
                        onClick={runConfirm}
                    >
                        {confirmDialog?.confirmLabel || "Confirm"}
                    </Button>
                }
            >
                <p className="text-sm leading-relaxed text-slate-700">
                    {confirmDialog?.message}
                </p>
            </Modal>
        </>
    );
};

export default SessionsWorkspace;
