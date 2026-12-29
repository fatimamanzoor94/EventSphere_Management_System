import { useState } from "react";
import { CheckCircle2, Mail, MapPin, MessageSquareText, Phone, Send } from "lucide-react";

import { http } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { Field } from "../../components/Ui";
import Button from "../../components/Button";

const ContactPage = () => {
    const { isAuthenticated } = useAuth();
    const toast = useToast();
    const [form, setForm] = useState({
        rating: 5,
        comment: "",
        name: "",
        email: "",
        isAnonymous: false
    });
    const [errors, setErrors] = useState({});
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);

    const submit = async (event) => {
        event.preventDefault();

        const nextErrors = {};
        const trimmedComment = form.comment.trim();

        if (!trimmedComment) {
            nextErrors.comment = "Please enter your message.";
        }

        if (!isAuthenticated && !form.isAnonymous) {
            const trimmedName = form.name.trim();
            const trimmedEmail = form.email.trim();

            if (!trimmedName) {
                nextErrors.name = "Full name is required.";
            } else if (trimmedName.length < 2) {
                nextErrors.name = "Full name must be at least 2 characters long.";
            }

            if (!trimmedEmail) {
                nextErrors.email = "Email address is required.";
            } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
                nextErrors.email = "Please enter a valid email address.";
            }
        }

        setErrors(nextErrors);

        if (Object.keys(nextErrors).length > 0) {
            return;
        }

        const payload = {
            rating: form.rating,
            comment: trimmedComment,
            isAnonymous: form.isAnonymous
        };

        if (!isAuthenticated && !form.isAnonymous) {
            payload.name = form.name.trim();
            payload.email = form.email.trim();
        }

        setSending(true);

        try {
            await http.post("/feedback", payload);
            setSent(true);
            setForm({
                rating: 5,
                comment: "",
                name: "",
                email: "",
                isAnonymous: false
            });
            setErrors({});
            toast.success("Thank you for your feedback!");
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="bg-app py-14">
            <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-3 lg:px-8">
                <div>
                    <p className="text-sm font-bold uppercase tracking-wider text-steel-600">
                        Contact
                    </p>
                    <h1 className="section-title mt-3">We are here to help</h1>
                    <p className="mt-3 text-slate-600">
                        Have a question, found an issue or want to share your experience?
                        Send us a message.
                    </p>

                    <div className="mt-8 space-y-4">
                        {[
                            { icon: Mail, label: "Email", value: "support@EventSphere.local" },
                            { icon: Phone, label: "Phone", value: "+92 300 0000000" },
                            { icon: MapPin, label: "Address", value: "Karachi, Pakistan" }
                        ].map((item) => {
                            const Icon = item.icon;
                            return (
                                <div key={item.label} className="flex items-start gap-3">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-steel-100 text-steel-600">
                                        <Icon className="h-5 w-5" />
                                    </span>
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                                            {item.label}
                                        </p>
                                        <p className="text-sm font-medium text-slate-700">{item.value}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {isAuthenticated && (
                        <p className="mt-8 rounded-xl border border-steel-100 bg-steel-100 p-4 text-sm text-heading">
                            Signed-in users can also open a tracked support ticket from the
                            <a href="/dashboard/support" className="font-bold underline"> help desk</a>.
                        </p>
                    )}
                </div>

                <div className="card p-6 lg:col-span-2">
                    <div className="mb-6 flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-steel-100 text-steel-600">
                            <MessageSquareText className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="font-bold text-heading">Share your feedback</h2>
                            <p className="text-sm text-slate-600">
                                Ratings are averaged into the platform statistics.
                            </p>
                        </div>
                    </div>

                    {sent && (
                        <div className="mb-5 flex items-center gap-2 rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-heading">
                            <CheckCircle2 className="h-4 w-4" /> Your response was recorded.
                        </div>
                    )}

                    <form onSubmit={submit} noValidate className="space-y-5">
                        {!isAuthenticated && (
                            <>
                                <Field label="Full name" required={!form.isAnonymous} error={errors.name}>
                                    <input
                                        type="text"
                                        className="input"
                                        autoComplete="name"
                                        placeholder="Your full name"
                                        value={form.name}
                                        onChange={(event) => {
                                            setForm((current) => ({ ...current, name: event.target.value }));
                                            if (errors.name) setErrors((current) => ({ ...current, name: "" }));
                                        }}
                                    />
                                </Field>
                                <Field label="Email address" required={!form.isAnonymous} error={errors.email}>
                                    <input
                                        type="email"
                                        className="input"
                                        autoComplete="email"
                                        placeholder="you@example.com"
                                        value={form.email}
                                        onChange={(event) => {
                                            setForm((current) => ({ ...current, email: event.target.value }));
                                            if (errors.email) setErrors((current) => ({ ...current, email: "" }));
                                        }}
                                    />
                                </Field>
                            </>
                        )}
                        <label className="flex items-center gap-2 text-sm text-slate-600">
                            <input
                                type="checkbox"
                                className="h-4 w-4 accent-steel-600"
                                checked={form.isAnonymous}
                                onChange={(event) => {
                                    setForm((current) => ({ ...current, isAnonymous: event.target.checked }));
                                    setErrors((current) => ({ ...current, name: "", email: "" }));
                                }}
                            />
                            Submit anonymously
                        </label>
                        <Field label="How would you rate your experience?">
                            <div className="flex gap-2">
                                {[1, 2, 3, 4, 5].map((value) => (
                                    <Button key={value} variant="bare" size="bare" type="button" onClick={() => setForm((current) => ({ ...current, rating: value }))} className={`!flex !h-11 !w-11 !rounded-xl !border !p-0 !text-lg transition ${ form.rating>= value ? "border-warning bg-warning-soft text-heading" : "border-line bg-white text-slate-600 hover:border-warning/40" }`} aria-label={`${value} star${value> 1 ? "s" : ""}`}>
                                        ★
                                    </Button>
                                ))}
                            </div>
                        </Field>
                        <Field label="Your message" required error={errors.comment}>
                            <textarea
                                className="input min-h-36 resize-y"
                                placeholder="Tell us what you think…"
                                required
                                value={form.comment}
                                onChange={(event) => {
                                    setForm((current) => ({ ...current, comment: event.target.value }));
                                    if (errors.comment) setErrors((current) => ({ ...current, comment: "" }));
                                }}
                            />
                        </Field>
                        <Button variant="primary" type="submit" disabled={sending} icon={Send}>{sending ? "Sending…" : "Submit feedback"}
                        </Button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default ContactPage;