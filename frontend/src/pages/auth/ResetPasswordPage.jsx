import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, LockKeyhole } from "lucide-react";

import AuthShell from "../../components/AuthShell";
import { Field } from "../../components/Ui";
import { http } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import Button from "../../components/Button";

const ResetPasswordPage = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const [form, setForm] = useState({ password: "", confirmPassword: "" });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const submit = async (event) => {
        event.preventDefault();
        setError("");

        if (form.password !== form.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setSubmitting(true);

        try {
            const response = await http.post(`/auth/reset-password/${token}`, {
                password: form.password
            });
            toast.success(response.message);
            navigate("/login", { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AuthShell
            title="Choose a new password"
            subtitle="Use at least eight characters for your new password."
            footer={<Link to="/login" className="auth-link font-bold text-steel-600">← Back to login</Link>}
        >
            <form onSubmit={submit} className="space-y-5">
                {error && (
                    <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-heading">
                        {error}
                    </div>
                )}

                <Field label="New password" required>
                    <div className="relative">
                        <LockKeyhole className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                        <input
                            type="password"
                            className="input pl-9"
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={form.password}
                            onChange={(event) =>
                                setForm((current) => ({ ...current, password: event.target.value }))
                            }
                        />
                    </div>
                </Field>

                <Field label="Confirm new password" required>
                    <input
                        type="password"
                        className="input"
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={form.confirmPassword}
                        onChange={(event) =>
                            setForm((current) => ({
                                ...current,
                                confirmPassword: event.target.value
                            }))
                        }
                    />
                </Field>

                <Button variant="primary" fullWidth type="submit" disabled={submitting}>
                    <CheckCircle2 className="h-4 w-4" />
                    {submitting ? "Saving…" : "Set new password"}
                </Button>
            </form>

            <p className="mt-6 rounded-xl bg-warning-soft p-3 text-xs text-heading">
                Resetting your password signs you out of all active sessions.
            </p>
        </AuthShell>
    );
};

export default ResetPasswordPage;