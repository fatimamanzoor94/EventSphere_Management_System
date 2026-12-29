import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { ChevronLeft, MessageSquare, Plus, Search, Send, Users } from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { useToast } from "../../context/ToastContext";
import Loading from "../../components/Loading";
import { Avatar, EmptyState, ErrorState, Field, Modal, StatusBadge } from "../../components/Ui";
import { formatDateTime, formatTime } from "../../utils/format";
import Button from "../../components/Button";

const MessagesPage = () => {
    const { user } = useAuth();
    const toast = useToast();
    const { socket } = useSocket();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();

    const [selectedId, setSelectedId] = useState("");
    const [body, setBody] = useState("");
    const [sending, setSending] = useState(false);
    const [newOpen, setNewOpen] = useState(false);
    const [mobileChatOpen, setMobileChatOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [newForm, setNewForm] = useState({ participantId: "", subject: "" });
    const messageListRef = useRef(null);
    const handledDeepLink = useRef("");
    const pendingUserLink = useRef("");

    const conversations = useAsync(() => http.get("/messaging/conversations"), []);
    const participants = useAsync(() => http.get("/messaging/participants?limit=100"), []);
    const messages = useAsync(
        () => (selectedId
            ? http.get(`/messaging/conversations/${selectedId}/messages?limit=100`)
            : Promise.resolve({ messages: [] })),
        [selectedId]
    );

    const reload = async () => {
        await Promise.all([conversations.run(), messages.run()]);
    };

    const openConversation = useCallback(async (id, { updateUrl = false } = {}) => {
        if (!id) return;

        const conversationId = String(id);
        setSelectedId(conversationId);
        setMobileChatOpen(true);

        if (updateUrl) {
            handledDeepLink.current = conversationId;
            setSearchParams((previous) => {
                const params = new URLSearchParams(previous);
                params.set("conversation", conversationId);
                params.delete("user");
                return params;
            }, { replace: true });
        }

        try {
            await http.patch(`/messaging/conversations/${conversationId}/read`);
            await conversations.run();
        } catch {
            // The thread still opens even if read receipts cannot be updated.
        }
    }, [conversations.run, setSearchParams]);

    const selectConversation = (id) => openConversation(id, { updateUrl: true });

    const conversationParam = searchParams.get("conversation");
    const stateConversation = location.state?.openConversationId;

    /* Supports both shareable ?conversation= and the existing navigation state. */
    useEffect(() => {
        const target = conversationParam || stateConversation;
        if (!target || handledDeepLink.current === String(target)) return;

        handledDeepLink.current = String(target);
        openConversation(target);
    }, [conversationParam, stateConversation, openConversation]);

    /* ?user= opens an existing thread, or safely reuses/creates one. */
    const userParam = searchParams.get("user");

    useEffect(() => {
        if (!userParam || handledDeepLink.current === `user:${userParam}`) return;
        if (conversations.loading) return;

        const key = `user:${userParam}`;
        const existing = conversations.data?.conversations?.find(
            (item) => String(item.otherParticipant?._id) === String(userParam)
        );

        if (existing) {
            openConversation(existing._id, { updateUrl: true });
            handledDeepLink.current = key;
            return;
        }

        if (pendingUserLink.current === key) return;
        pendingUserLink.current = key;

        http.post("/messaging/conversations", { participantId: userParam })
            .then((response) => {
                const opened = openConversation(response.conversation?._id, { updateUrl: true });
                handledDeepLink.current = key;
                return opened;
            })
            .catch((err) => {
                pendingUserLink.current = "";
                toast.error(err.message);
            });
    }, [userParam, conversations.loading, conversations.data, openConversation, toast]);

    useEffect(() => {
        const node = messageListRef.current;
        if (!node) return;

        node.scrollTop = node.scrollHeight;
        /* On short threads the page scrolls instead of the message panel. */
        node.lastElementChild?.scrollIntoView({ block: "end" });
    }, [messages.data, messages.loading, selectedId]);

    useEffect(() => {
        if (!socket) return undefined;

        const onNewMessage = (payload) => {
            conversations.run().catch(() => {});
            if (payload?.conversationId === selectedId) {
                messages.run().catch(() => {});
                if (mobileChatOpen) {
                    http.patch(`/messaging/conversations/${selectedId}/read`)
                        .then(() => conversations.run())
                        .catch(() => {});
                }
            }
        };
        const onRead = () => conversations.run().catch(() => {});

        socket.on("message:new", onNewMessage);
        socket.on("message:read", onRead);
        return () => {
            socket.off("message:new", onNewMessage);
            socket.off("message:read", onRead);
        };
    }, [socket, selectedId, mobileChatOpen, conversations.run, messages.run]);

    const send = async (event) => {
        event.preventDefault();
        if (!body.trim() || !selectedId) return;

        setSending(true);
        try {
            await http.post(`/messaging/conversations/${selectedId}/messages`, { body });
            setBody("");
            await reload();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSending(false);
        }
    };

    const createConversation = async (event) => {
        event.preventDefault();
        if (!newForm.participantId) return;

        try {
            const response = await http.post("/messaging/conversations", newForm);
            setNewOpen(false);
            setNewForm({ participantId: "", subject: "" });
            if (response.conversation?._id) {
                await openConversation(response.conversation._id, { updateUrl: true });
            } else {
                await conversations.run();
            }
            toast.success(response.message || "Conversation ready.");
        } catch (err) {
            toast.error(err.message);
        }
    };

    const filteredParticipants = useMemo(() => {
        const term = search.trim().toLowerCase();
        return (participants.data?.participants || []).filter((item) =>
            !term || item.fullName.toLowerCase().includes(term) || String(item.role).toLowerCase().includes(term)
        );
    }, [participants.data, search]);

    const selected = conversations.data?.conversations?.find(
        (item) => String(item._id) === String(selectedId)
    );

    return (
        <div>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-steel-600">Account</p>
                    <h1 className="mt-1 text-2xl font-extrabold text-heading">Messages</h1>
                    <p className="mt-1 text-sm text-slate-500">Direct conversations with verified platform members.</p>
                </div>
                <Button variant="primary" type="button" onClick={() => setNewOpen(true)} icon={Plus}>New conversation
                </Button>
            </div>

            <div className="card grid min-h-[560px] overflow-hidden md:grid-cols-[minmax(280px,320px)_minmax(0,1fr)]">
                <div className={`min-w-0 flex-col border-b border-slate-100 md:flex md:border-b-0 md:border-r ${mobileChatOpen ? "hidden" : "flex"}`}>
                    <div className="shrink-0 border-b border-slate-100 px-4 py-3">
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-heading">Conversations</p>
                            <span className="rounded-full bg-steel-100 px-2 py-0.5 text-[11px] font-bold text-navy-700">
                                {conversations.data?.count || 0}
                            </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-muted">
                            Latest message from each thread
                        </p>
                    </div>
                    {conversations.loading ? (
                        <Loading label="Loading conversations…" />
                    ) : conversations.error ? (
                        <ErrorState message={conversations.error.message} onRetry={conversations.run} />
                    ) : conversations.data?.conversations?.length === 0 ? (
                        <EmptyState title="No conversations yet" description="Start one using the button above." icon={MessageSquare} />
                    ) : (
                        <div className="thin-scroll max-h-[620px] min-h-0 flex-1 divide-y divide-line overflow-x-hidden overflow-y-auto">
                            {conversations.data.conversations.map((conversation) => {
                                const active = selectedId === conversation._id;
                                const preview = conversation.lastMessage?.body || "No messages yet";

                                return (
                                    <Button
                                        key={conversation._id}
                                        variant="bare"
                                        type="button"
                                        onClick={() => selectConversation(conversation._id)}
                                        className={`!flex !w-full !items-center !gap-3 !rounded-none !border-l-2 !px-4 !py-3 !text-left !transition hover:bg-app ${
                                            active ? "!border-l-steel-600 !bg-steel-100" : "!border-l-transparent"
                                        }`}
                                    >
                                        <Avatar name={conversation.otherParticipant?.fullName} size="sm" src={conversation.otherParticipant?.avatar} />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-slate-800">
                                                {conversation.otherParticipant?.fullName || "Member"}
                                            </p>
                                            <p className="mt-1 truncate text-xs text-slate-500" title={preview}>
                                                {preview}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                                            <span className="whitespace-nowrap text-[10px] text-muted">
                                                {formatTime(conversation.lastMessage?.createdAt)}
                                            </span>
                                            {conversation.unreadCount > 0 && (
                                                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-steel-600 px-1 text-[10px] font-bold text-white">
                                                    {conversation.unreadCount}
                                                </span>
                                            )}
                                        </div>
                                    </Button>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className={`min-w-0 flex-col md:flex md:min-h-[560px] ${mobileChatOpen ? "flex min-h-[520px]" : "hidden"}`}>
                    {!selected ? (
                        <EmptyState title="Select a conversation" description="Choose a thread to read and reply." icon={MessageSquare} />
                    ) : (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <div className="flex min-w-0 items-center gap-3">
                                    <Button
                                        variant="icon-neutral"
                                        size="icon"
                                        icon={ChevronLeft}
                                        className="md:hidden"
                                        aria-label="Back to conversations"
                                        onClick={() => setMobileChatOpen(false)}
                                    />
                                    <Avatar name={selected.otherParticipant?.fullName} size="sm" src={selected.otherParticipant?.avatar} />
                                    <div className="min-w-0">
                                        <p className="truncate font-bold text-heading">
                                            {selected.otherParticipant?.fullName}
                                        </p>
                                        <p className="truncate text-xs text-slate-500">
                                            {selected.subject || selected.expo?.title || "Direct message"}
                                        </p>
                                    </div>
                                </div>
                                <StatusBadge value={selected.otherParticipant?.role} />
                            </div>

                            <div ref={messageListRef} className="thin-scroll flex-1 space-y-3 overflow-x-hidden overflow-y-auto bg-app/60 p-5">
                                {messages.loading ? (
                                    <Loading label="Loading messages…" />
                                ) : messages.error ? (
                                    <ErrorState message={messages.error.message} onRetry={messages.run} />
                                ) : messages.data?.messages?.length === 0 ? (
                                    <EmptyState title="Start the conversation" description="Send the first message below." icon={Send} />
                                ) : (
                                    messages.data.messages.map((message) => {
                                        const senderId = String(message.sender?._id || message.sender);
                                        const mine = senderId === String(user?._id);

                                        return (
                                            <div key={message._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                                                <div className={`min-w-0 max-w-[70%] [overflow-wrap:anywhere] rounded-2xl px-4 py-3 shadow-sm ${
                                                    mine
                                                        ? "rounded-br-sm bg-steel-600 text-white"
                                                        : "rounded-bl-sm border border-slate-100 bg-white text-slate-700"
                                                }`}>
                                                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.body}</p>
                                                    <p className={`mt-1.5 text-[10px] ${mine ? "text-steel-100" : "text-muted"}`}>
                                                        {formatDateTime(message.createdAt)}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            <form onSubmit={send} className="flex min-w-0 items-end gap-2 border-t border-slate-100 p-4">
                                <textarea
                                    className="input min-h-12 max-h-32 min-w-0 flex-1 resize-y"
                                    placeholder="Write a message…"
                                    value={body}
                                    onChange={(event) => setBody(event.target.value)}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter" && !event.shiftKey) {
                                            event.preventDefault();
                                            send(event);
                                        }
                                    }}
                                />
                                <Button variant="primary" type="submit" className="shrink-0" disabled={sending || !body.trim()} icon={Send}>{sending ? "Sending…" : "Send"}
                                </Button>
                            </form>
                        </>
                    )}
                </div>
            </div>

            <Modal open={newOpen} onClose={() => setNewOpen(false)} title="New conversation">
                <form onSubmit={createConversation} className="space-y-4">
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                        <input
                            className="input pl-9"
                            placeholder="Search active members…"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>

                    {participants.loading ? (
                        <Loading label="Loading members…" />
                    ) : participants.error ? (
                        <ErrorState message={participants.error.message} onRetry={participants.run} />
                    ) : filteredParticipants.length === 0 ? (
                        <EmptyState title="No members found" icon={Users} />
                    ) : (
                        <div className="thin-scroll max-h-64 space-y-2 overflow-y-auto">
                            {filteredParticipants.map((participant) => {
                                const active = newForm.participantId === participant._id;
                                return (
                                    <Button key={participant._id} variant="bare" type="button" onClick={() => setNewForm((current) => ({ ...current, participantId: participant._id }))} className={`!flex-col !items-stretch !justify-start !gap-0 !rounded-xl w-full border !p-3 text-left transition ${ active ? "border-steel-500 bg-steel-100" : "border-line hover:border-steel-200" }`}>
                                        <Avatar name={participant.fullName} size="sm" />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold text-slate-800">{participant.fullName}</p>
                                            <p className="text-xs text-slate-500">
                                                {participant.role}{participant.organization && ` · ${participant.organization}`}
                                            </p>
                                        </div>
                                    </Button>
                                );
                            })}
                        </div>
                    )}

                    <Field label="Subject">
                        <input
                            className="input"
                            maxLength={150}
                            placeholder="e.g. Booth enquiry"
                            value={newForm.subject}
                            onChange={(event) => setNewForm((current) => ({ ...current, subject: event.target.value }))}
                        />
                    </Field>

                    <Button variant="primary" fullWidth type="submit" disabled={!newForm.participantId}>
                        Start conversation
                    </Button>
                </form>
            </Modal>
        </div>
    );
};

export default MessagesPage;
