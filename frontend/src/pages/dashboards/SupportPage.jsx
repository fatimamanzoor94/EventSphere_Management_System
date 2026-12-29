import { useEffect, useRef, useState } from "react";
import { CheckCircle2, HelpCircle, MessageSquareReply, Plus, Send, Ticket } from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Loading from "../../components/Loading";
import { EmptyState, ErrorState, Field, Modal, StatusBadge } from "../../components/Ui";
import { formatDateTime } from "../../utils/format";
import {
    hasMeaningfulSupportDescription,
    hasMeaningfulSupportSubject,
    SUPPORT_DESCRIPTION_MEANINGFUL_MESSAGE,
    SUPPORT_SUBJECT_MEANINGFUL_MESSAGE
} from "../../utils/validators";
import Button from "../../components/Button";

const SUPPORT_RULES = {
    subjectMin: 5,
    subjectMax: 100,
    descriptionMin: 20,
    descriptionMax: 1000
};

const SUPPORT_CATEGORIES = ["Account", "Expo", "Booth", "Session", "Payment", "Other"];
const SUPPORT_PRIORITIES = ["Low", "Medium", "High"];
const EMPTY_TICKET_FORM = {
    subject: "",
    description: "",
    category: "Other",
    priority: "Medium"
};
const TICKET_FIELDS = ["subject", "category", "priority", "description"];

const validateTicketField = (key, values) => {
    switch (key) {
        case "subject": {
            const value = String(values.subject || "").trim();
            if (!value) return "Subject is required.";
            if (value.length < SUPPORT_RULES.subjectMin) {
                return `Subject must be at least ${SUPPORT_RULES.subjectMin} characters.`;
            }
            if (value.length > SUPPORT_RULES.subjectMax) {
                return `Subject cannot exceed ${SUPPORT_RULES.subjectMax} characters.`;
            }
            if (!hasMeaningfulSupportSubject(value)) {
                return SUPPORT_SUBJECT_MEANINGFUL_MESSAGE;
            }
            return "";
        }
        case "category":
            return SUPPORT_CATEGORIES.includes(values.category)
                ? ""
                : "Select a valid category.";
        case "priority":
            return SUPPORT_PRIORITIES.includes(values.priority)
                ? ""
                : "Select a valid priority.";
        case "description": {
            const value = String(values.description || "").trim();
            if (!value) return "Description is required.";
            if (value.length < SUPPORT_RULES.descriptionMin) {
                return `Description must be at least ${SUPPORT_RULES.descriptionMin} characters.`;
            }
            if (value.length > SUPPORT_RULES.descriptionMax) {
                return `Description cannot exceed ${SUPPORT_RULES.descriptionMax} characters.`;
            }
            if (!hasMeaningfulSupportDescription(value)) {
                return SUPPORT_DESCRIPTION_MEANINGFUL_MESSAGE;
            }
            return "";
        }
        default:
            return "";
    }
};

const validateTicketForm = (values) =>
    TICKET_FIELDS.reduce((nextErrors, key) => {
        const message = validateTicketField(key, values);
        if (message) nextErrors[key] = message;
        return nextErrors;
    }, {});

const SupportPage = () => {
    const { role } = useAuth();
    const toast = useToast();
    const isAdmin = role === "Admin";

    const [selectedId, setSelectedId] = useState("");
    const [createOpen, setCreateOpen] = useState(false);
    const [response, setResponse] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [formErrors, setFormErrors] = useState({});
    const [touched, setTouched] = useState({});
    const [form, setForm] = useState({ ...EMPTY_TICKET_FORM });
    const fieldRefs = useRef({});
    const submittingRef = useRef(false);

    const tickets = useAsync(
        () => http.get(isAdmin ? "/support" : "/support/mine"),
        [isAdmin]
    );

    const detail = useAsync(
        () => (selectedId ? http.get(`/support/${selectedId}`) : Promise.resolve(null)),
        [selectedId],
        { immediate: false }
    );

    /* Run after the ticket id is committed so the request closure sees it. */
    useEffect(() => {
        if (!selectedId) return;
        detail.run().catch(() => {});
    }, [selectedId, detail.run]);

    const reload = async () => {
        await tickets.run();
        if (selectedId) await detail.run();
    };

    const openTicket = (id) => {
        setSelectedId(id);
        setResponse("");
    };

    const updateTicketError = (key, message) => {
        setFormErrors((current) => {
            const next = { ...current };
            if (message) {
                next[key] = message;
            } else {
                delete next[key];
            }
            return next;
        });
    };

    const setTicketField = (key, value) => {
        const nextForm = { ...form, [key]: value };
        setForm(nextForm);

        if (touched[key] || formErrors[key]) {
            updateTicketError(key, validateTicketField(key, nextForm));
        }
    };

    const blurTicketField = (key) => {
        setTouched((current) => ({ ...current, [key]: true }));
        updateTicketError(key, validateTicketField(key, form));
    };

    const focusFirstInvalid = (field) => {
        requestAnimationFrame(() => {
            const node = fieldRefs.current[field];
            if (node && typeof node.focus === "function") {
                node.focus();
            }
        });
    };

    const resetTicketForm = () => {
        setForm({ ...EMPTY_TICKET_FORM });
        setFormErrors({});
        setTouched({});
    };

    const createTicket = async (event) => {
        event.preventDefault();

        if (submittingRef.current) {
            return;
        }

        const nextErrors = validateTicketForm(form);
        setFormErrors(nextErrors);
        setTouched(
            TICKET_FIELDS.reduce((nextTouched, key) => {
                nextTouched[key] = true;
                return nextTouched;
            }, {})
        );

        const firstInvalid = TICKET_FIELDS.find((key) => nextErrors[key]);
        if (firstInvalid) {
            focusFirstInvalid(firstInvalid);
            return;
        }

        submittingRef.current = true;
        setSubmitting(true);

        try {
            const res = await http.post("/support", {
                subject: form.subject.trim(),
                description: form.description.trim(),
                category: form.category,
                priority: form.priority
            });
            toast.success("Support ticket created. Administrators have been notified.");
            setCreateOpen(false);
            resetTicketForm();
            const created = res?.ticket;
            if (created?._id) {
                tickets.setData((current) => {
                    const existing = current?.tickets || [];
                    if (existing.some((item) => item._id === created._id)) return current;
                    const nextTickets = [created, ...existing];
                    return { ...current, tickets: nextTickets, count: (current?.count || existing.length) + 1 };
                });
            }
            await tickets.run().catch(() => {});
        } catch (err) {
            const serverErrors = err?.data?.errors;
            const fieldErrors = {};

            if (serverErrors && typeof serverErrors === "object" && !Array.isArray(serverErrors)) {
                TICKET_FIELDS.forEach((key) => {
                    const value = serverErrors[key];
                    const message = Array.isArray(value) ? value[0] : value;
                    if (message) {
                        fieldErrors[key] = String(message);
                    }
                });
            }

            if (Object.keys(fieldErrors).length > 0) {
                setFormErrors(fieldErrors);
                setTouched((current) => {
                    const next = { ...current };
                    Object.keys(fieldErrors).forEach((key) => {
                        next[key] = true;
                    });
                    return next;
                });
                focusFirstInvalid(Object.keys(fieldErrors)[0]);
                toast.error(err?.data?.message || "Please correct the highlighted fields.");
            } else {
                toast.error(err?.message || "Could not create the ticket. Please try again.");
            }
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    const addResponse = async (event) => {
        event.preventDefault();
        if (!response.trim() || !selectedId) return;
        try {
            await http.post(`/support/${selectedId}/responses`, { message: response });
            toast.success("Response added.");
            setResponse("");
            await reload();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const updateStatus = async (status) => {
        try {
            await http.patch(`/support/${selectedId}/status`, { status });
            toast.success(`Ticket marked ${status}.`);
            await reload();
        } catch (err) {
            toast.error(err.message);
        }
    };

    return (
        <div>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-steel-600">Account</p>
                    <h1 className="mt-1 text-2xl font-extrabold text-heading">Help & support</h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {isAdmin ? "Review and resolve tickets from all members." : "Track your requests and reply to administrators."}
                    </p>
                </div>
                <Button variant="primary" type="button" onClick={() => { resetTicketForm(); setCreateOpen(true); }} icon={Plus}>New ticket
                </Button>
            </div>

            <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
                <div className="card overflow-hidden">
                    <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-heading">
                        {isAdmin ? "All tickets" : "My tickets"} ({tickets.data?.count || 0})
                    </div>
                    {tickets.loading ? (
                        <Loading label="Loading tickets…" />
                    ) : tickets.error ? (
                        <ErrorState message={tickets.error.message} onRetry={tickets.run} />
                    ) : tickets.data?.tickets?.length === 0 ? (
                        <EmptyState title="No support tickets" description="Create one if you need assistance." icon={Ticket} />
                    ) : (
                        <div className="thin-scroll max-h-[640px] divide-y divide-line overflow-y-auto">
                            {tickets.data.tickets.map((ticket) => (
                                <Button key={ticket._id} variant="bare" type="button" onClick={() => openTicket(ticket._id)} className={`!flex-col !items-stretch !justify-start !gap-0 !rounded-none w-full !px-4 !py-3 text-left transition hover:bg-app ${ selectedId === ticket._id ? "bg-steel-100" : "" }`}>
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="line-clamp-2 text-sm font-semibold text-slate-800">{ticket.subject}</p>
                                        <StatusBadge value={ticket.status} />
                                    </div>
                                    <p className="mt-1 text-xs text-muted">
                                        {isAdmin ? ticket.user?.fullName : ticket.category} · {formatDateTime(ticket.createdAt)}
                                    </p>
                                </Button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="card min-h-[520px] p-5">
                    {!selectedId ? (
                        <EmptyState title="Select a ticket" description="Choose a request to view its details and conversation." icon={HelpCircle} />
                    ) : detail.loading ? (
                        <Loading label="Loading ticket…" />
                    ) : detail.error ? (
                        <ErrorState message={detail.error.message} onRetry={detail.run} />
                    ) : detail.data?.ticket ? (
                        <TicketDetail
                            ticket={detail.data.ticket}
                            isAdmin={isAdmin}
                            response={response}
                            setResponse={setResponse}
                            onRespond={addResponse}
                            onStatus={updateStatus}
                        />
                    ) : null}
                </div>
            </div>

            <Modal
                open={createOpen}
                onClose={() => {
                    if (submitting) return;
                    setCreateOpen(false);
                    resetTicketForm();
                }}
                title="Open a support ticket"
                size="lg"
                busy={submitting}
            >
                <form onSubmit={createTicket} noValidate className="grid gap-4 sm:grid-cols-2">
                    <Field
                        label="Subject"
                        required
                        className="sm:col-span-2"
                        error={formErrors.subject}
                        errorId="ticket-subject-error"
                        labelFor="ticket-subject"
                    >
                        <input
                            id="ticket-subject"
                            ref={(node) => { fieldRefs.current.subject = node; }}
                            className={`input ${formErrors.subject ? "input-invalid" : ""}`}
                            maxLength={SUPPORT_RULES.subjectMax}
                            value={form.subject}
                            onChange={(event) => setTicketField("subject", event.target.value)}
                            onBlur={() => blurTicketField("subject")}
                            placeholder="Briefly describe the issue"
                            aria-invalid={formErrors.subject ? "true" : undefined}
                            aria-describedby={`ticket-subject-counter${formErrors.subject ? " ticket-subject-error" : ""}`}
                        />
                        <p id="ticket-subject-counter" className="mt-1 text-xs text-muted">
                            {form.subject.length}/{SUPPORT_RULES.subjectMax}
                        </p>
                    </Field>
                    <Field
                        label="Category"
                        error={formErrors.category}
                        errorId="ticket-category-error"
                        labelFor="ticket-category"
                    >
                        <select
                            id="ticket-category"
                            ref={(node) => { fieldRefs.current.category = node; }}
                            className={`input ${formErrors.category ? "input-invalid" : ""}`}
                            value={form.category}
                            onChange={(event) => setTicketField("category", event.target.value)}
                            onBlur={() => blurTicketField("category")}
                            aria-invalid={formErrors.category ? "true" : undefined}
                            aria-describedby={formErrors.category ? "ticket-category-error" : undefined}
                        >
                            {SUPPORT_CATEGORIES.map((item) => (
                                <option key={item}>{item}</option>
                            ))}
                        </select>
                    </Field>
                    <Field
                        label="Priority"
                        error={formErrors.priority}
                        errorId="ticket-priority-error"
                        labelFor="ticket-priority"
                    >
                        <select
                            id="ticket-priority"
                            ref={(node) => { fieldRefs.current.priority = node; }}
                            className={`input ${formErrors.priority ? "input-invalid" : ""}`}
                            value={form.priority}
                            onChange={(event) => setTicketField("priority", event.target.value)}
                            onBlur={() => blurTicketField("priority")}
                            aria-invalid={formErrors.priority ? "true" : undefined}
                            aria-describedby={formErrors.priority ? "ticket-priority-error" : undefined}
                        >
                            {SUPPORT_PRIORITIES.map((item) => (
                                <option key={item}>{item}</option>
                            ))}
                        </select>
                    </Field>
                    <Field
                        label="Description"
                        required
                        className="sm:col-span-2"
                        error={formErrors.description}
                        errorId="ticket-description-error"
                        labelFor="ticket-description"
                    >
                        <textarea
                            id="ticket-description"
                            ref={(node) => { fieldRefs.current.description = node; }}
                            className={`input min-h-32 resize-y ${formErrors.description ? "input-invalid" : ""}`}
                            maxLength={SUPPORT_RULES.descriptionMax}
                            value={form.description}
                            onChange={(event) => setTicketField("description", event.target.value)}
                            onBlur={() => blurTicketField("description")}
                            placeholder="Include any details that will help us resolve this."
                            aria-invalid={formErrors.description ? "true" : undefined}
                            aria-describedby={`ticket-description-counter${formErrors.description ? " ticket-description-error" : ""}`}
                        />
                        <p id="ticket-description-counter" className="mt-1 text-xs text-muted">
                            {form.description.length}/{SUPPORT_RULES.descriptionMax}
                        </p>
                    </Field>
                    <Button variant="primary" className="sm:col-span-2" type="submit" icon={Send} loading={submitting} disabled={submitting}>
                        {submitting ? "Submitting..." : "Submit ticket"}
                    </Button>
                </form>
            </Modal>
        </div>
    );
};

const TicketDetail = ({ ticket, isAdmin, response, setResponse, onRespond, onStatus }) => (
    <div>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
            <div>
                <h3 className="text-lg font-bold text-heading">{ticket.subject}</h3>
                <p className="mt-1 text-xs text-slate-500">
                    {ticket.category} · {ticket.priority} priority · opened {formatDateTime(ticket.createdAt)}
                </p>
                {isAdmin && ticket.user && (
                    <p className="mt-1 text-xs text-slate-500">Submitted by {ticket.user.fullName} ({ticket.user.role})</p>
                )}
            </div>
            <StatusBadge value={ticket.status} />
        </div>

        <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{ticket.description}</p>

        {isAdmin && (
            <div className="mt-6 flex flex-wrap gap-2">
                {["Open", "In Progress", "Resolved", "Closed"].map((status) => (
                    <Button
                        key={status}
                        type="button"
                        variant={ticket.status === status ? "primary" : "secondary"}
                        size="sm"
                        disabled={ticket.status === status}
                        onClick={() => onStatus(status)}
                        icon={status === "Resolved" ? CheckCircle2 : undefined}
                    >
                        {status}
                    </Button>
                ))}
            </div>
        )}

        <div className="mt-7">
            <h4 className="text-sm font-bold text-heading">Conversation</h4>
            <div className="mt-3 space-y-3">
                {(ticket.responses || []).length === 0 ? (
                    <p className="rounded-xl bg-app p-4 text-sm text-slate-500">No responses yet.</p>
                ) : (
                    ticket.responses.map((item, index) => (
                        <div key={item._id || index} className="rounded-xl border border-slate-100 p-4">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-slate-800">
                                    {item.user?.fullName || (isAdmin ? "Support team" : "You")}
                                </p>
                                <span className="text-xs text-muted">{formatDateTime(item.createdAt)}</span>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{item.message}</p>
                        </div>
                    ))
                )}
            </div>
        </div>

        <form onSubmit={onRespond} className="mt-6">
            <Field label="Add a response">
                <textarea
                    className="input min-h-24 resize-y"
                    value={response}
                    onChange={(event) => setResponse(event.target.value)}
                    placeholder="Write your reply…"
                />
            </Field>
            <Button variant="primary" className="mt-3" type="submit" disabled={!response.trim()} icon={MessageSquareReply}>Send response
            </Button>
        </form>
    </div>
);

export default SupportPage;
