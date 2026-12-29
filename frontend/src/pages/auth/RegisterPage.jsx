import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
    AlertCircle,
    Building2,
    CalendarDays,
    Check,
    CheckCircle2,
    Eye,
    EyeOff,
    ShieldCheck,
    TicketCheck
} from "lucide-react";

import AuthShell from "../../components/AuthShell";
import Button from "../../components/Button";
import FormField from "../../components/FormField";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { http } from "../../api/client";
import {
    KNOWN_ERROR_KEYS,
    UI_FIELDS,
    getFirstInvalidField,
    getRetryAfterSeconds,
    normalizeEmail,
    normalizeFullName,
    passwordChecklist,
    suggestEmailDomain,
    toMessageArray,
    validateConfirmPassword,
    validateConsent,
    validateEmail,
    validateFullName,
    validatePassword,
    validateRegistration,
    validateRole
} from "../../utils/validators";

const roles = [
    { value: "Organizer", label: "Organizer", icon: CalendarDays, description: "Host and manage expos" },
    { value: "Exhibitor", label: "Exhibitor", icon: Building2, description: "Showcase your company" },
    { value: "Attendee", label: "Attendee", icon: TicketCheck, description: "Explore and attend" }
];

const checklistItems = [
    ["length", "8-64 characters"],
    ["uppercase", "Uppercase"],
    ["lowercase", "Lowercase"],
    ["number", "Number"],
    ["special", "Special character"],
    ["noSpaces", "No spaces"]
];

const PasswordChecklist = ({ password }) => {
    const checks = passwordChecklist(password);

    return (
        <ul
            id="password-checklist"
            className="password-checklist"
            aria-label="Password requirements"
        >
            {checklistItems.map(([key, label]) => (
                <li key={key} className={checks[key] ? "is-met" : ""}>
                    <span className="password-checklist__marker" aria-hidden="true">
                        {checks[key] ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                    </span>
                    <span>{label}</span>
                    <span className="sr-only">{checks[key] ? "met" : "not met"}</span>
                </li>
            ))}
        </ul>
    );
};

const RegisterPage = () => {
    const { register } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const [params] = useSearchParams();

    const requestedRole = params.get("role");
    const initialRole = roles.some((item) => item.value === requestedRole)
        ? requestedRole
        : "Attendee";

    const [form, setForm] = useState({
        fullName: "",
        email: "",
        password: "",
        confirmPassword: "",
        role: initialRole,
        privacyPolicyAccepted: false,
        termsAccepted: false,
        marketingConsent: false
    });

    const [errors, setErrors] = useState({});
    const [errorSources, setErrorSources] = useState({});
    const [touched, setTouched] = useState({});
    const [banner, setBanner] = useState({ text: "", tone: "error" });
    const [emailSuggestion, setEmailSuggestion] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [createdEmail, setCreatedEmail] = useState("");
    const [emailSent, setEmailSent] = useState(true);
    const [resending, setResending] = useState(false);
    const [resendMessage, setResendMessage] = useState("");
    const [resendCooldown, setResendCooldown] = useState(0);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [rateLimitedUntil, setRateLimitedUntil] = useState(null);

    const submittingRef = useRef(false);
    const fieldRefs = useRef({});

    const rateLimited = Boolean(rateLimitedUntil);

    useEffect(() => {
        if (!rateLimitedUntil) {
            return undefined;
        }

        const timer = setTimeout(() => {
            setRateLimitedUntil(null);
            setBanner((current) =>
                current.text.startsWith("Too many registration attempts")
                    ? { text: "", tone: "error" }
                    : current
            );
        }, Math.max(0, rateLimitedUntil - Date.now()));

        return () => clearTimeout(timer);
    }, [rateLimitedUntil]);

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

    const updateFieldError = (key, messages, source = "client") => {
        const list = toMessageArray(messages);

        setErrors((current) => {
            const next = { ...current };
            if (list.length) {
                next[key] = list;
            } else {
                delete next[key];
            }
            return next;
        });

        setErrorSources((current) => {
            const next = { ...current };
            if (list.length) {
                next[key] = source;
            } else {
                delete next[key];
            }
            return next;
        });
    };

    const clearFieldError = (key) => updateFieldError(key, [], "client");

    const applyErrors = (nextErrors, source = "client") => {
        setErrors(nextErrors);
        setErrorSources(
            Object.fromEntries(Object.keys(nextErrors).map((field) => [field, source]))
        );
    };

    const validateSingleField = (key, values) => {
        switch (key) {
            case "fullName":
                return validateFullName(values.fullName);
            case "email":
                return validateEmail(values.email);
            case "password":
                return validatePassword(values.password, {
                    email: values.email,
                    fullName: values.fullName
                });
            case "confirmPassword":
                return validateConfirmPassword(values.confirmPassword, values.password);
            case "role":
                return validateRole(values.role);
            case "privacyPolicyAccepted":
            case "termsAccepted":
                return validateConsent(values[key], key);
            case "marketingConsent":
                return typeof values.marketingConsent === "boolean"
                    ? []
                    : ["Marketing consent must be a boolean."];
            default:
                return [];
        }
    };

    const markTouched = (keys) => {
        setTouched((current) => {
            const next = { ...current };
            for (const key of keys) {
                next[key] = true;
            }
            return next;
        });
    };

    const focusFirstInvalid = (field) => {
        requestAnimationFrame(() => {
            const node = fieldRefs.current[field];

            if (node && typeof node.focus === "function") {
                node.focus();
                node.scrollIntoView({ behavior: "smooth", block: "center" });
            }
        });
    };

    const setField = (key, value) => {
        const nextForm = { ...form, [key]: value };
        setForm(nextForm);

        if (key === "email") {
            setEmailSuggestion(null);
        }

        // Any chosen role card is valid, so switching role clears the slate.
        if (key === "role") {
            applyErrors({}, "client");
            setTouched({});
            setBanner({ text: "", tone: "error" });
            return;
        }

        // Server errors are stale as soon as the user edits the field.
        if (errorSources[key] === "server") {
            clearFieldError(key);
        } else if (touched[key] || errors[key]) {
            updateFieldError(key, validateSingleField(key, nextForm), "client");
        }

        // A password change can make an existing confirm-password error stale.
        if (key === "password" && (errors.confirmPassword || errorSources.confirmPassword)) {
            if (errorSources.confirmPassword === "server") {
                clearFieldError("confirmPassword");
            } else {
                updateFieldError(
                    "confirmPassword",
                    validateConfirmPassword(nextForm.confirmPassword, nextForm.password),
                    "client"
                );
            }
        }
    };

    const handleBlur = (key) => {
        markTouched([key]);
        updateFieldError(key, validateSingleField(key, form), "client");

        if (key === "email") {
            setEmailSuggestion(suggestEmailDomain(form.email));
        }

        if (
            key === "password" &&
            form.confirmPassword &&
            (errors.confirmPassword || errorSources.confirmPassword)
        ) {
            markTouched(["confirmPassword"]);
            updateFieldError(
                "confirmPassword",
                validateConfirmPassword(form.confirmPassword, form.password),
                "client"
            );
        }
    };

    const handleRequestError = (err) => {
        const data = err?.data || {};
        const serverErrors = {};

        if (data.errors && typeof data.errors === "object" && !Array.isArray(data.errors)) {
            Object.entries(data.errors).forEach(([key, value]) => {
                const messages = toMessageArray(value);
                if (messages.length) {
                    serverErrors[key] = messages;
                }
            });
        }

        const fieldErrors = {};
        Object.entries(serverErrors).forEach(([key, messages]) => {
            if (UI_FIELDS.has(key)) {
                fieldErrors[key] = messages;
            }
        });

        applyErrors(fieldErrors, "server");
        markTouched(Object.keys(fieldErrors));

        const status = err?.status;
        const bodyErrors = toMessageArray(serverErrors._body);
        const unknownEntries = Object.entries(serverErrors).filter(
            ([key]) => !KNOWN_ERROR_KEYS.has(key)
        );

        if (status === 429) {
            const headerSeconds = getRetryAfterSeconds(err?.headers);
            // Cross-origin dev setups can hide Retry-After behind CORS. Fall
            // back to the known server windows so the wait time is still shown.
            const fallbackSeconds = /for this email/i.test(data.message || "")
                ? 15 * 60
                : 60 * 60;
            const seconds = headerSeconds ?? fallbackSeconds;
            const minutes = Math.max(1, Math.ceil(seconds / 60));
            const waitPhrase = `in ${headerSeconds === null ? "about " : ""}${minutes} minute${
                minutes === 1 ? "" : "s"
            }`;

            setRateLimitedUntil(Date.now() + seconds * 1000);
            setBanner({ text: `Too many registration attempts. Please try again ${waitPhrase}.`, tone: "error" });
            return;
        }

        if (!status) {
            setBanner({ text: "Unable to reach the server. Please check your connection.", tone: "error" });
            return;
        }

        if (status === 413) {
            setBanner({ text: data.message || "The request is too large. Please try again.", tone: "error" });
            return;
        }

        if (status === 400 || status === 409) {
            if (bodyErrors.length) {
                setBanner({ text: bodyErrors[0], tone: "error" });
                return;
            }

            if (unknownEntries.length) {
                const details = unknownEntries
                    .map(([key, messages]) => `${key}: ${messages[0]}`)
                    .join(" ");
                setBanner({ text: `Some fields could not be validated. ${details}`, tone: "error" });
                return;
            }

            const first = getFirstInvalidField(fieldErrors);
            if (first) {
                setBanner({ text: "Please review the fields marked below.", tone: "warning" });
                focusFirstInvalid(first);
            } else {
                setBanner({
                    text: data.message || err.message || "Please check your details and try again.",
                    tone: "error"
                });
            }
            return;
        }

        setBanner({
            text: data.message || err.message || "Something went wrong. Please try again.",
            tone: "error"
        });
    };

    const submit = async (event) => {
        event.preventDefault();

        if (submittingRef.current || rateLimited) {
            return;
        }

        setBanner({ text: "", tone: "error" });

        const clientErrors = validateRegistration(form);
        applyErrors(clientErrors, "client");
        markTouched(UI_FIELDS);

        const firstInvalid = getFirstInvalidField(clientErrors);
        if (firstInvalid) {
            setBanner({ text: "Please review the fields marked below.", tone: "warning" });
            focusFirstInvalid(firstInvalid);
            return;
        }

        submittingRef.current = true;
        setSubmitting(true);

        try {
            const response = await register({
                fullName: normalizeFullName(form.fullName),
                email: normalizeEmail(form.email),
                password: form.password,
                role: form.role,
                privacyPolicyAccepted: form.privacyPolicyAccepted === true,
                termsAccepted: form.termsAccepted === true,
                marketingConsent: form.marketingConsent === true
            });

            setCreatedEmail(normalizeEmail(form.email));
            setEmailSent(response?.emailSent !== false);
            setResendCooldown(0);
            toast.success(
                response?.emailSent === false
                    ? "Account created. Please use Resend email to get a verification link."
                    : "Account created! Check your email to verify your account."
            );
        } catch (err) {
            handleRequestError(err);
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    const resendVerification = async () => {
        if (!createdEmail || resending || resendCooldown > 0) {
            return;
        }

        setResending(true);
        setResendMessage("");

        try {
            const response = await http.post("/auth/resend-verification", { email: createdEmail });

            if (response?.emailSent === false) {
                setResendMessage("We could not send the verification email. Please try again soon.");
            } else {
                setEmailSent(true);
                setResendMessage(response.message || "Verification email sent.");
            }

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

    if (createdEmail) {
        return (
            <AuthShell
                title="Check your email"
                subtitle="One more step to activate your EventSphere account."
                footer={
                    <Link
                        to="/register"
                        onClick={() => {
                            setCreatedEmail("");
                            setResendMessage("");
                        }}
                        className="auth-link font-bold text-steel-600"
                    >
                        Wrong email? Register again
                    </Link>
                }
            >
                <div className="card p-8 text-center" role="status">
                    <CheckCircle2 className="mx-auto h-12 w-12 text-royal" />
                    <h2 className="mt-4 text-lg font-bold text-heading">Registration successful</h2>
                    {emailSent ? (
                        <p className="mt-2 text-sm text-slate-600">
                            We sent a verification link to <strong>{createdEmail}</strong>. Please verify
                            your email to activate your account.
                        </p>
                    ) : (
                        <div className="form-banner form-banner-warning mt-4 text-left" role="alert">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                                Account created, but we could not send the verification email to{" "}
                                <strong>{createdEmail}</strong>. Please use Resend email.
                            </span>
                        </div>
                    )}
                    <Button
                        variant="primary"
                        fullWidth
                        className="mt-6"
                        type="button"
                        onClick={resendVerification}
                        loading={resending}
                        disabled={resending || resendCooldown > 0}
                    >
                        {resending
                            ? "Sending…"
                            : resendCooldown > 0
                                ? `Resend email in ${resendCooldown}s`
                                : "Resend email"}
                    </Button>
                    {resendMessage && (
                        <p className="mt-3 text-xs text-slate-600" role="status">
                            {resendMessage}
                        </p>
                    )}
                    <Button
                        variant="bare"
                        size="bare"
                        className="auth-link mt-4 font-bold text-steel-600"
                        type="button"
                        onClick={() => navigate("/login")}
                    >
                        Continue to login
                    </Button>
                </div>
            </AuthShell>
        );
    }

    return (
        <AuthShell
            title="Create your account"
            subtitle="Choose how you want to use EventSphere and get started in minutes."
            footer={
                <>
                    Already have an account?{" "}
                    <Link to="/login" className="auth-link font-bold text-steel-600">
                        Log in
                    </Link>
                </>
            }
        >
            <form onSubmit={submit} noValidate className="space-y-5">
                {banner.text && (
                    <div
                        className={`form-banner ${
                            banner.tone === "warning" ? "form-banner-warning" : "form-banner-error"
                        }`}
                        role="alert"
                    >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{banner.text}</span>
                    </div>
                )}

                <FormField
                    label="I want to join as"
                    required
                    error={errors.role}
                    touched={touched.role}
                    errorId="role-error"
                    injectA11y={false}
                >
                    {({ invalid, describedBy }) => (
                        <div
                            ref={(node) => {
                                fieldRefs.current.role = node;
                            }}
                            tabIndex={-1}
                            className={`role-card-grid ${invalid ? "role-group-invalid" : ""}`}
                            role="radiogroup"
                            aria-label="I want to join as"
                            aria-invalid={invalid ? "true" : undefined}
                            aria-describedby={describedBy}
                        >
                            {roles.map((item) => {
                                const Icon = item.icon;
                                const active = form.role === item.value;

                                return (
                                    <Button
                                        key={item.value}
                                        variant="bare"
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        onClick={() => setField("role", item.value)}
                                        className="role-card"
                                    >
                                        <Icon
                                            className={`role-card__icon ${
                                                active ? "text-steel-600" : "text-muted"
                                            }`}
                                        />
                                        <p className="role-card__title">{item.label}</p>
                                        <p className="role-card__description">{item.description}</p>
                                    </Button>
                                );
                            })}
                        </div>
                    )}
                </FormField>

                <FormField
                    label="Full name"
                    required
                    error={errors.fullName}
                    touched={touched.fullName}
                    errorId="fullName-error"
                    labelFor="fullName"
                >
                    {({ invalid, describedBy }) => (
                        <input
                            id="fullName"
                            ref={(node) => {
                                fieldRefs.current.fullName = node;
                            }}
                            type="text"
                            className={`input ${invalid ? "input-invalid" : ""}`}
                            required
                            autoComplete="name"
                            placeholder="Your full name"
                            value={form.fullName}
                            aria-invalid={invalid ? "true" : undefined}
                            aria-describedby={describedBy}
                            onChange={(event) => setField("fullName", event.target.value)}
                            onBlur={() => handleBlur("fullName")}
                        />
                    )}
                </FormField>

                <FormField
                    label="Email address"
                    required
                    error={errors.email}
                    touched={touched.email}
                    errorId="email-error"
                    labelFor="email"
                    hint={
                        emailSuggestion ? (
                            <span className="email-suggestion">
                                {emailSuggestion.message}{" "}
                                <button
                                    type="button"
                                    className="font-bold underline"
                                    onClick={() => {
                                        setField("email", emailSuggestion.value);
                                        setEmailSuggestion(null);
                                        updateFieldError("email", [], "client");
                                    }}
                                >
                                    Use this
                                </button>
                            </span>
                        ) : null
                    }
                    hintTone="warning"
                >
                    {({ invalid, describedBy }) => (
                        <input
                            id="email"
                            ref={(node) => {
                                fieldRefs.current.email = node;
                            }}
                            type="email"
                            className={`input ${invalid ? "input-invalid" : ""}`}
                            required
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={form.email}
                            aria-invalid={invalid ? "true" : undefined}
                            aria-describedby={describedBy}
                            onChange={(event) => setField("email", event.target.value)}
                            onBlur={() => handleBlur("email")}
                        />
                    )}
                </FormField>

                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        label="Password"
                        required
                        error={errors.password}
                        touched={touched.password}
                        errorId="password-error"
                        labelFor="password"
                        hint={<PasswordChecklist password={form.password} />}
                    >
                        {({ invalid, describedBy }) => (
                            <div className="relative">
                                <input
                                    id="password"
                                    ref={(node) => {
                                        fieldRefs.current.password = node;
                                    }}
                                    type={showPassword ? "text" : "password"}
                                    className={`input pr-11 ${invalid ? "input-invalid" : ""}`}
                                    required
                                    minLength={8}
                                    autoComplete="new-password"
                                    placeholder="••••••••"
                                    value={form.password}
                                    aria-invalid={invalid ? "true" : undefined}
                                    aria-describedby={describedBy}
                                    onChange={(event) => setField("password", event.target.value)}
                                    onBlur={() => handleBlur("password")}
                                />
                                <button
                                    type="button"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-steel-600"
                                    onClick={() => setShowPassword((visible) => !visible)}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                    aria-pressed={showPassword}
                                >
                                    {showPassword ? (
                                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                        <Eye className="h-4 w-4" aria-hidden="true" />
                                    )}
                                </button>
                            </div>
                        )}
                    </FormField>

                    <FormField
                        label="Confirm password"
                        required
                        error={errors.confirmPassword}
                        touched={touched.confirmPassword}
                        errorId="confirmPassword-error"
                        labelFor="confirmPassword"
                    >
                        {({ invalid, describedBy }) => (
                            <div className="relative">
                                <input
                                    id="confirmPassword"
                                    ref={(node) => {
                                        fieldRefs.current.confirmPassword = node;
                                    }}
                                    type={showConfirmPassword ? "text" : "password"}
                                    className={`input pr-11 ${invalid ? "input-invalid" : ""}`}
                                    required
                                    minLength={8}
                                    autoComplete="new-password"
                                    placeholder="••••••••"
                                    value={form.confirmPassword}
                                    aria-invalid={invalid ? "true" : undefined}
                                    aria-describedby={describedBy}
                                    onChange={(event) =>
                                        setField("confirmPassword", event.target.value)
                                    }
                                    onBlur={() => handleBlur("confirmPassword")}
                                />
                                <button
                                    type="button"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-steel-600"
                                    onClick={() =>
                                        setShowConfirmPassword((visible) => !visible)
                                    }
                                    aria-label={
                                        showConfirmPassword ? "Hide password" : "Show password"
                                    }
                                    aria-pressed={showConfirmPassword}
                                >
                                    {showConfirmPassword ? (
                                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                        <Eye className="h-4 w-4" aria-hidden="true" />
                                    )}
                                </button>
                            </div>
                        )}
                    </FormField>
                </div>

                <div className="space-y-3 rounded-xl border border-line bg-white p-4">
                    <FormField
                        error={errors.privacyPolicyAccepted}
                        touched={touched.privacyPolicyAccepted}
                        errorId="privacyPolicyAccepted-error"
                        injectA11y={false}
                    >
                        {({ invalid, describedBy }) => (
                            <label className="consent-row flex items-start gap-2.5 text-sm text-slate-600">
                                <input
                                    id="privacyPolicyAccepted"
                                    ref={(node) => {
                                        fieldRefs.current.privacyPolicyAccepted = node;
                                    }}
                                    type="checkbox"
                                    className={`mt-0.5 h-4 w-4 accent-steel-600 ${invalid ? "checkbox-invalid" : ""}`}
                                    checked={form.privacyPolicyAccepted}
                                    aria-invalid={invalid ? "true" : undefined}
                                    aria-describedby={describedBy}
                                    onChange={(event) =>
                                        setField("privacyPolicyAccepted", event.target.checked)
                                    }
                                    onBlur={() => handleBlur("privacyPolicyAccepted")}
                                />
                                I accept the <span className="font-semibold text-steel-600">privacy policy</span>.
                            </label>
                        )}
                    </FormField>

                    <FormField
                        error={errors.termsAccepted}
                        touched={touched.termsAccepted}
                        errorId="termsAccepted-error"
                        injectA11y={false}
                    >
                        {({ invalid, describedBy }) => (
                            <label className="consent-row flex items-start gap-2.5 text-sm text-slate-600">
                                <input
                                    id="termsAccepted"
                                    ref={(node) => {
                                        fieldRefs.current.termsAccepted = node;
                                    }}
                                    type="checkbox"
                                    className={`mt-0.5 h-4 w-4 accent-steel-600 ${invalid ? "checkbox-invalid" : ""}`}
                                    checked={form.termsAccepted}
                                    aria-invalid={invalid ? "true" : undefined}
                                    aria-describedby={describedBy}
                                    onChange={(event) =>
                                        setField("termsAccepted", event.target.checked)
                                    }
                                    onBlur={() => handleBlur("termsAccepted")}
                                />
                                I accept the <span className="font-semibold text-steel-600">terms of service</span>.
                            </label>
                        )}
                    </FormField>

                    <FormField
                        error={errors.marketingConsent}
                        touched={touched.marketingConsent}
                        errorId="marketingConsent-error"
                        injectA11y={false}
                    >
                        {({ invalid, describedBy }) => (
                            <label className="consent-row flex items-start gap-2.5 text-sm text-slate-600">
                                <input
                                    id="marketingConsent"
                                    ref={(node) => {
                                        fieldRefs.current.marketingConsent = node;
                                    }}
                                    type="checkbox"
                                    className={`mt-0.5 h-4 w-4 accent-steel-600 ${invalid ? "checkbox-invalid" : ""}`}
                                    checked={form.marketingConsent}
                                    aria-invalid={invalid ? "true" : undefined}
                                    aria-describedby={describedBy}
                                    onChange={(event) =>
                                        setField("marketingConsent", event.target.checked)
                                    }
                                    onBlur={() => handleBlur("marketingConsent")}
                                />
                                Optional: send me event updates and offers.
                            </label>
                        )}
                    </FormField>
                </div>

                <Button
                    variant="primary"
                    fullWidth
                    type="submit"
                    loading={submitting}
                    disabled={submitting || rateLimited}
                >
                    {submitting
                        ? "Creating account…"
                        : rateLimited
                            ? "Please wait…"
                            : "Create account"}
                </Button>

                <p className="flex items-center justify-center gap-1.5 text-xs text-slate-600">
                    <ShieldCheck className="h-3.5 w-3.5" /> Your password is securely hashed.
                </p>
            </form>
        </AuthShell>
    );
};

export default RegisterPage;