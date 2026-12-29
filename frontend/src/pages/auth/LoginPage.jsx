import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

import AuthShell from "../../components/AuthShell";
import { Field } from "../../components/Ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Button from "../../components/Button";
import { http } from "../../api/client";
import { getRetryAfterSeconds } from "../../utils/validators";

const LoginPage = () => {
    const { login } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const location = useLocation();

    const [form, setForm] = useState({ email: "", password: "" });
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [unverifiedEmail, setUnverifiedEmail] = useState("");
    const [resending, setResending] = useState(false);
    const [resendMessage, setResendMessage] = useState("");
    const [resendCooldown, setResendCooldown] = useState(0);

    const cooldownActive = resendCooldown > 0;

    useEffect(() => {
        if (!cooldownActive) {
            return undefined;
        }

        const timer = setInterval(() => {
            setResendCooldown((seconds) => Math.max(0, seconds - 1));
        }, 1000);

        return () => clearInterval(timer);
    }, [cooldownActive]);

    const submit = async (event) => {
        event.preventDefault();
        setError("");
        setUnverifiedEmail("");
        setResendMessage("");
        setResendCooldown(0);
        setSubmitting(true);

        try {
            const user = await login(form.email.trim(), form.password);
            toast.success(`Welcome back, ${user.fullName.split(" ")[0]}!`);
            const destination = location.state?.from?.pathname || "/dashboard";
            navigate(destination, { replace: true });
        } catch (err) {
            setError(err.message);

            if (err?.status === 403 && err?.data?.code === "EMAIL_NOT_VERIFIED") {
                setUnverifiedEmail(form.email.trim().toLowerCase());
            }
        } finally {
            setSubmitting(false);
        }
    };

    const resendVerification = async () => {
        if (!unverifiedEmail || resending || resendCooldown > 0) {
            return;
        }

        setResending(true);
        setResendMessage("");

        try {
            const response = await http.post("/auth/resend-verification", {
                email: unverifiedEmail
            });
            setResendMessage(
                response?.emailSent === false
                    ? "We could not send the verification email. Please try again soon."
                    : response.message || "Verification email sent."
            );
            setResendCooldown(60);
        } catch (err) {
            if (err?.status === 429) {
                const seconds = getRetryAfterSeconds(err?.headers) ?? 60;
                setResendCooldown(seconds);
                const minutes = Math.max(1, Math.ceil(seconds / 60));
                setResendMessage(`Please wait about ${minutes} minute${minutes === 1 ? "" : "s"} before resending.`);
            } else {
                setResendMessage(err?.message || "Unable to resend the verification email.");
            }
        } finally {
            setResending(false);
        }
    };

    return (
        <AuthShell
            title="Welcome back"
            subtitle="Log in to manage your expos, booths, sessions and connections."
            footer={
                <>
                    New to EventSphere?{" "}
                    <Link to="/register" className="auth-link font-bold text-steel-600">
                        Create an account
                    </Link>
                </>
            }
        >
            <form onSubmit={submit} className="space-y-5">
                {error && (
                    <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-heading">
                        {error}
                    </div>
                )}

                {unverifiedEmail && (
                    <div className="rounded-xl border border-warning/40 bg-warning-soft p-3 text-sm text-heading">
                        <p>Need a new link? We can send another verification email.</p>
                        <Button
                            variant="secondary"
                            size="sm"
                            className="mt-2"
                            type="button"
                            onClick={resendVerification}
                            loading={resending}
                            disabled={resending || resendCooldown > 0}
                        >
                            {resending
                                ? "Sending…"
                                : resendCooldown > 0
                                    ? `Resend email in ${resendCooldown}s`
                                    : "Resend verification email"}
                        </Button>
                        {resendMessage && (
                            <p className="mt-2 text-xs" role="status">{resendMessage}</p>
                        )}
                    </div>
                )}

                <Field label="Email address" required>
                    <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                        <input
                            type="email"
                            autoComplete="email"
                            required
                            className="input pl-9"
                            placeholder="you@example.com"
                            value={form.email}
                            onChange={(event) =>
                                setForm((current) => ({ ...current, email: event.target.value }))
                            }
                        />
                    </div>
                </Field>

                <Field label="Password" required>
                    <div className="relative">
                        <LockKeyhole className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                        <input
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            required
                            className="input pl-9 pr-11"
                            placeholder="Your password"
                            value={form.password}
                            onChange={(event) =>
                                setForm((current) => ({ ...current, password: event.target.value }))
                            }
                        />
                        <Button variant="icon-neutral" size="icon" className="absolute right-3 top-2.5" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} icon={showPassword ? EyeOff : Eye} />
                    </div>
                </Field>

                <div className="flex items-center justify-end">
                    <Link to="/forgot-password" className="auth-link text-sm font-medium text-steel-600">
                        Forgot password?
                    </Link>
                </div>

                <Button variant="primary" fullWidth type="submit" disabled={submitting}>
                    {submitting ? "Signing in…" : "Log in"}
                </Button>
            </form>

            <p className="mt-6 rounded-xl bg-slate-100 p-3 text-xs leading-relaxed text-slate-600">
                After login you will be taken to the dashboard for your account role.
                Contact support if you need access changed.
            </p>
        </AuthShell>
    );
};

export default LoginPage;