import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Send } from "lucide-react";

import AuthShell from "../../components/AuthShell";
import { Field } from "../../components/Ui";
import { http } from "../../api/client";
import Button from "../../components/Button";

const ForgotPasswordPage = () => {
    const [email, setEmail] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const submit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        setError("");
        setMessage("");

        try {
            const response = await http.post("/auth/forgot-password", { email });
            setMessage(response.message);
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AuthShell
            title="Reset your password"
            subtitle="Enter your email and we will send you a secure reset link."
            footer={<Link to="/login" className="auth-link font-bold text-steel-600">← Back to login</Link>}
        >
            <form onSubmit={submit} className="space-y-5">
                {message && (
                    <div className="rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-heading">
                        {message}
                    </div>
                )}
                {error && (
                    <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-heading">
                        {error}
                    </div>
                )}

                <Field label="Email address" required>
                    <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                        <input
                            type="email"
                            required
                            className="input pl-9"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                        />
                    </div>
                </Field>

                <Button variant="primary" fullWidth type="submit" disabled={submitting} icon={Send}>{submitting ? "Sending…" : "Send reset link"}
                </Button>
            </form>

            <p className="mt-6 rounded-xl bg-slate-100 p-3 text-xs leading-relaxed text-slate-600">
                For security, the response is the same whether or not an account exists.
                Reset links expire after a short period.
            </p>
        </AuthShell>
    );
};

export default ForgotPasswordPage;