import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    BadgeCheck,
    Ban,
    CheckCircle2,
    MailCheck,
    MailWarning,
    Save,
    ShieldCheck,
    Trash2,
    Upload,
    UserRound
} from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { Avatar, Field, StatusBadge } from "../../components/Ui";
import { formatDateTime } from "../../utils/format";
import {
    normalizePakistaniPhone,
    normalizeProfileBio,
    normalizeProfileFullName,
    normalizeProfileOrganization,
    PROFILE_AVATAR_PREVIEW_MESSAGE,
    PROFILE_FIELD_ORDER,
    validateProfile
} from "../../utils/validators";
import Button from "../../components/Button";

const ALLOWED_AVATAR_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp"
];
const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

const ProfilePage = () => {
    const { user, refreshUser } = useAuth();
    const toast = useToast();

    const [profile, setProfile] = useState({
        fullName: "",
        phone: "",
        organization: "",
        bio: "",
        avatar: ""
    });
    const [consent, setConsent] = useState({
        privacyPolicyAccepted: false,
        termsAccepted: false,
        marketingConsent: false
    });
    const [savingProfile, setSavingProfile] = useState(false);
    const [savingConsent, setSavingConsent] = useState(false);
    const [requestText, setRequestText] = useState("");
    const [requestType, setRequestType] = useState("deactivate");
    const [avatarFile, setAvatarFile] = useState(null);
    const [avatarPreview, setAvatarPreview] = useState("");
    const [avatarError, setAvatarError] = useState("");
    const [avatarPreviewError, setAvatarPreviewError] = useState(false);
    const [profileErrors, setProfileErrors] = useState({});
    const [touched, setTouched] = useState({});
    const avatarInputRef = useRef(null);
    const fieldRefs = useRef({});
    const savingProfileRef = useRef(false);

    useEffect(() => {
        if (!avatarPreview) return undefined;
        return () => URL.revokeObjectURL(avatarPreview);
    }, [avatarPreview]);

    const { data: consentData, run: reloadConsent } = useAsync(
        () => http.get("/auth/consent-records"),
        []
    );

    useEffect(() => {
        if (!user) return;
        setProfile({
            fullName: user.fullName || "",
            phone: user.phone || "",
            organization: user.organization || "",
            bio: user.bio || "",
            avatar: user.avatar || ""
        });
        setConsent({
            privacyPolicyAccepted: Boolean(user.privacyPolicyAccepted),
            termsAccepted: Boolean(user.termsAccepted),
            marketingConsent: Boolean(user.marketingConsent)
        });
    }, [user]);

    const updateProfileError = (field, message) => {
        setProfileErrors((current) => {
            const next = { ...current };

            if (message) {
                next[field] = message;
            } else {
                delete next[field];
            }

            return next;
        });
    };

    const setProfileField = (field, value) => {
        const nextProfile = { ...profile, [field]: value };
        setProfile(nextProfile);

        if (touched[field] || profileErrors[field]) {
            const nextErrors = validateProfile(nextProfile, {
                hasAvatarFile: Boolean(avatarFile)
            });
            updateProfileError(field, nextErrors[field] || "");
        }
    };

    const blurProfileField = (field) => {
        setTouched((current) => ({ ...current, [field]: true }));
        const nextErrors = validateProfile(profile, {
            hasAvatarFile: Boolean(avatarFile)
        });
        updateProfileError(field, nextErrors[field] || "");
    };

    const focusProfileField = (field) => {
        requestAnimationFrame(() => {
            const node = fieldRefs.current[field];

            if (node && typeof node.focus === "function") {
                node.focus({ preventScroll: true });
                node.scrollIntoView?.({ block: "center", behavior: "smooth" });
            }
        });
    };

    const handleAvatarSelect = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const hasAllowedExtension = /\.(jpe?g|png|webp)$/i.test(file.name || "");

        if (!ALLOWED_AVATAR_TYPES.includes(file.type) || !hasAllowedExtension) {
            setAvatarError("Please choose a JPG, JPEG, PNG or WEBP image.");
            setAvatarPreviewError(false);
            event.target.value = "";
            return;
        }

        if (file.size > MAX_AVATAR_SIZE) {
            setAvatarError("Image must be 2 MB or smaller.");
            setAvatarPreviewError(false);
            event.target.value = "";
            return;
        }

        setAvatarError("");
        setAvatarPreviewError(false);
        updateProfileError("avatar", "");
        setAvatarFile(file);
        setAvatarPreview(URL.createObjectURL(file));
        // The uploaded file takes priority over the URL field.
        setProfile((current) => ({ ...current, avatar: "" }));
        event.target.value = "";
    };

    const clearAvatar = () => {
        setAvatarFile(null);
        setAvatarPreview("");
        setAvatarError("");
        setAvatarPreviewError(false);
        updateProfileError("avatar", "");
        setProfile((current) => ({ ...current, avatar: "" }));
        if (avatarInputRef.current) {
            avatarInputRef.current.value = "";
        }
    };

    const saveProfile = async (event) => {
        event.preventDefault();

        if (savingProfileRef.current) {
            return;
        }

        const nextErrors = validateProfile(profile, {
            hasAvatarFile: Boolean(avatarFile)
        });

        if (avatarError) {
            nextErrors.avatar = avatarError;
        }

        if (Object.keys(nextErrors).length > 0) {
            setProfileErrors(nextErrors);
            setTouched(
                Object.fromEntries(PROFILE_FIELD_ORDER.map((field) => [field, true]))
            );
            focusProfileField(
                PROFILE_FIELD_ORDER.find((field) => nextErrors[field]) || "fullName"
            );
            return;
        }

        if (!hasProfileChanges) {
            return;
        }

        savingProfileRef.current = true;
        setSavingProfile(true);
        setProfileErrors({});

        try {
            let response;

            if (avatarFile) {
                const formData = new FormData();
                formData.append("fullName", normalizedProfile.fullName);
                formData.append("phone", normalizedProfile.phone);
                formData.append("organization", normalizedProfile.organization);
                formData.append("bio", normalizedProfile.bio);
                formData.append("avatar", avatarFile);
                response = await http.put("/auth/profile", formData, {
                    headers: { "Content-Type": "multipart/form-data" }
                });
            } else {
                response = await http.put("/auth/profile", normalizedProfile);
            }

            await refreshUser();

            if (response?.user) {
                setProfile({
                    fullName: response.user.fullName || "",
                    phone: response.user.phone || "",
                    organization: response.user.organization || "",
                    bio: response.user.bio || "",
                    avatar: response.user.avatar || ""
                });
            }

            setAvatarFile(null);
            setAvatarPreview("");
            setAvatarError("");
            setAvatarPreviewError(false);
            setProfileErrors({});
            setTouched({});
            if (avatarInputRef.current) {
                avatarInputRef.current.value = "";
            }
            toast.success("Profile updated.");
        } catch (err) {
            const serverErrors = err?.data?.errors;

            if (serverErrors && typeof serverErrors === "object" && !Array.isArray(serverErrors)) {
                const mappedErrors = {};

                for (const field of PROFILE_FIELD_ORDER) {
                    const values = Array.isArray(serverErrors[field])
                        ? serverErrors[field]
                        : [serverErrors[field]];
                    const message = values.find(
                        (value) => typeof value === "string" && value.trim()
                    );

                    if (message) {
                        mappedErrors[field] = message;
                    }
                }

                if (Object.keys(mappedErrors).length > 0) {
                    setProfileErrors(mappedErrors);
                    setTouched(
                        Object.fromEntries(
                            PROFILE_FIELD_ORDER.map((field) => [field, true])
                        )
                    );
                    focusProfileField(
                        PROFILE_FIELD_ORDER.find((field) => mappedErrors[field]) ||
                            "fullName"
                    );
                }
            }

            toast.error(err.message);
        } finally {
            savingProfileRef.current = false;
            setSavingProfile(false);
        }
    };

    const saveConsent = async () => {
        setSavingConsent(true);
        try {
            await http.put("/auth/consent", consent);
            await refreshUser();
            await reloadConsent();
            toast.success("Privacy preferences saved.");
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSavingConsent(false);
        }
    };

    const resendVerification = async () => {
        try {
            const response = await http.post("/auth/resend-verification");
            toast.success(response.message);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const submitRequest = async (event) => {
        event.preventDefault();
        try {
            const response = await http.post("/auth/account-request", {
                action: requestType,
                reason: requestText
            });
            toast.success(response.message);
            setRequestText("");
        } catch (err) {
            toast.error(err.message);
        }
    };

    const normalizedProfile = {
        fullName: normalizeProfileFullName(profile.fullName),
        phone:
            normalizePakistaniPhone(profile.phone) ??
            String(profile.phone || "").trim(),
        organization: normalizeProfileOrganization(profile.organization),
        bio: normalizeProfileBio(profile.bio),
        avatar: avatarFile ? "" : String(profile.avatar || "").trim()
    };
    const savedProfile = {
        fullName: normalizeProfileFullName(user?.fullName),
        phone:
            normalizePakistaniPhone(user?.phone) ??
            String(user?.phone || "").trim(),
        organization: normalizeProfileOrganization(user?.organization),
        bio: normalizeProfileBio(user?.bio),
        avatar: String(user?.avatar || "").trim()
    };
    const hasProfileChanges =
        Boolean(avatarFile) ||
        PROFILE_FIELD_ORDER.some(
            (field) => normalizedProfile[field] !== savedProfile[field]
        );
    const avatarFieldError = avatarError || profileErrors.avatar;

    return (
        <div className="min-h-screen bg-app">
            <header className="border-b border-line bg-white">
                <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4 sm:px-6">
                    <Button as={Link} variant="secondary" size="sm" to="/dashboard">
                        <ArrowLeft className="h-4 w-4" /> Dashboard
                    </Button>
                    <h1 className="text-lg font-bold text-heading">Profile & privacy</h1>
                </div>
            </header>

            <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-1">
                    <div className="card p-6 text-center">
                        <div className="mx-auto w-fit">
                            <Avatar
                                name={user?.fullName}
                                size="lg"
                                src={avatarPreview || profile.avatar}
                                onLoad={() => setAvatarPreviewError(false)}
                                onError={() => setAvatarPreviewError(true)}
                            />
                        </div>
                        <h2 className="mt-4 text-lg font-bold text-heading">{user?.fullName}</h2>
                        <p className="text-sm text-slate-600">{user?.email}</p>
                        <div className="mt-3 flex flex-wrap justify-center gap-2">
                            <StatusBadge value={user?.role} />
                            {user?.isEmailVerified ? (
                                <span className="badge bg-success-soft text-heading">Verified</span>
                            ) : (
                                <span className="badge bg-warning-soft text-heading">Unverified</span>
                            )}
                        </div>
                        <Button variant="secondary" size="sm" fullWidth className="mt-5" type="button" onClick={resendVerification} icon={MailCheck}>Resend verification email
                        </Button>
                    </div>

                    <div className="card p-6">
                        <h3 className="font-bold text-heading">Privacy preferences</h3>
                        <div className="mt-4 space-y-3">
                            {[
                                ["privacyPolicyAccepted", "Privacy policy"],
                                ["termsAccepted", "Terms of service"],
                                ["marketingConsent", "Marketing updates"]
                            ].map(([key, label]) => (
                                <label key={key} className="flex items-center justify-between gap-3 text-sm text-slate-600">
                                    {label}
                                    <input
                                        type="checkbox"
                                        className="h-4 w-4 accent-steel-600"
                                        checked={consent[key]}
                                        onChange={(event) =>
                                            setConsent((current) => ({
                                                ...current,
                                                [key]: event.target.checked
                                            }))
                                        }
                                    />
                                </label>
                            ))}
                        </div>
                        <Button variant="primary" fullWidth className="mt-5" type="button" onClick={saveConsent} disabled={savingConsent} icon={Save}>{savingConsent ? "Saving..." : "Save preferences"}
                        </Button>
                    </div>
                </div>

                <div className="space-y-6 lg:col-span-2">
                    <form onSubmit={saveProfile} noValidate className="card p-6">
                        <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-steel-100 text-steel-600">
                                <UserRound className="h-5 w-5" />
                            </span>
                            <div>
                                <h2 className="font-bold text-heading">Personal details</h2>
                                <p className="text-xs text-slate-600">Your email address cannot be changed here.</p>
                            </div>
                        </div>
                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                            <Field
                                label="Full name"
                                required
                                className="sm:col-span-2"
                                error={profileErrors.fullName}
                                errorId="profile-full-name-error"
                                labelFor="profile-full-name"
                            >
                                <input
                                    id="profile-full-name"
                                    ref={(node) => { fieldRefs.current.fullName = node; }}
                                    className={`input ${profileErrors.fullName ? "input-invalid" : ""}`}
                                    maxLength={60}
                                    autoComplete="name"
                                    value={profile.fullName}
                                    onChange={(event) => setProfileField("fullName", event.target.value)}
                                    onBlur={() => blurProfileField("fullName")}
                                    aria-invalid={profileErrors.fullName ? "true" : undefined}
                                    aria-describedby={profileErrors.fullName ? "profile-full-name-error" : undefined}
                                />
                            </Field>
                            <Field
                                label="Phone"
                                error={profileErrors.phone}
                                errorId="profile-phone-error"
                                labelFor="profile-phone"
                            >
                                <input
                                    id="profile-phone"
                                    ref={(node) => { fieldRefs.current.phone = node; }}
                                    className={`input ${profileErrors.phone ? "input-invalid" : ""}`}
                                    maxLength={20}
                                    inputMode="tel"
                                    autoComplete="tel"
                                    placeholder="03001234567"
                                    value={profile.phone}
                                    onChange={(event) => setProfileField("phone", event.target.value)}
                                    onBlur={() => blurProfileField("phone")}
                                    aria-invalid={profileErrors.phone ? "true" : undefined}
                                    aria-describedby={profileErrors.phone ? "profile-phone-error" : undefined}
                                />
                            </Field>
                            <Field
                                label="Organization"
                                error={profileErrors.organization}
                                errorId="profile-organization-error"
                                labelFor="profile-organization"
                            >
                                <input
                                    id="profile-organization"
                                    ref={(node) => { fieldRefs.current.organization = node; }}
                                    className={`input ${profileErrors.organization ? "input-invalid" : ""}`}
                                    maxLength={80}
                                    autoComplete="organization"
                                    value={profile.organization}
                                    onChange={(event) => setProfileField("organization", event.target.value)}
                                    onBlur={() => blurProfileField("organization")}
                                    aria-invalid={profileErrors.organization ? "true" : undefined}
                                    aria-describedby={profileErrors.organization ? "profile-organization-error" : undefined}
                                />
                            </Field>
                            <Field
                                label="Avatar URL"
                                className="sm:col-span-2"
                                error={avatarFieldError}
                                errorId="profile-avatar-error"
                                labelFor="profile-avatar"
                            >
                                <input
                                    id="profile-avatar"
                                    ref={(node) => { fieldRefs.current.avatar = node; }}
                                    className={`input ${avatarFieldError ? "input-invalid" : ""}`}
                                    maxLength={500}
                                    placeholder="https://..."
                                    value={profile.avatar}
                                    onChange={(event) => {
                                        const value = event.target.value;

                                        setAvatarFile(null);
                                        setAvatarPreview("");
                                        setAvatarError("");
                                        setAvatarPreviewError(false);
                                        if (avatarInputRef.current) {
                                            avatarInputRef.current.value = "";
                                        }
                                        setProfile((current) => ({ ...current, avatar: value }));

                                        if (touched.avatar || profileErrors.avatar) {
                                            updateProfileError(
                                                "avatar",
                                                validateProfile(
                                                    { ...profile, avatar: value },
                                                    { hasAvatarFile: false }
                                                ).avatar || ""
                                            );
                                        }
                                    }}
                                    onBlur={() => blurProfileField("avatar")}
                                    aria-invalid={avatarFieldError ? "true" : undefined}
                                    aria-describedby={[
                                        avatarFieldError ? "profile-avatar-error" : "",
                                        avatarPreviewError && !avatarFile
                                            ? "profile-avatar-preview"
                                            : ""
                                    ].filter(Boolean).join(" ") || undefined}
                                />
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <Button as="label" variant="secondary" size="sm" className="cursor-pointer" icon={Upload}>
                                        {avatarFile ? "Choose another photo" : "Upload photo"}
                                        <input
                                            ref={avatarInputRef}
                                            type="file"
                                            accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                                            className="hidden"
                                            onChange={handleAvatarSelect}
                                            disabled={savingProfile}
                                        />
                                    </Button>
                                    {(avatarFile || profile.avatar) && (
                                        <Button
                                            variant="subtle"
                                            size="sm"
                                            type="button"
                                            icon={Trash2}
                                            onClick={clearAvatar}
                                            disabled={savingProfile}
                                        >
                                            Remove photo
                                        </Button>
                                    )}
                                    {avatarFile && (
                                        <span className="max-w-[220px] truncate text-xs text-slate-600">
                                            {avatarFile.name}
                                        </span>
                                    )}
                                </div>
                                {avatarPreviewError && !avatarFile && (
                                    <p id="profile-avatar-preview" className="mt-1 text-xs text-muted">
                                        {PROFILE_AVATAR_PREVIEW_MESSAGE}
                                    </p>
                                )}
                            </Field>
                            <Field
                                label="Bio"
                                className="sm:col-span-2"
                                error={profileErrors.bio}
                                errorId="profile-bio-error"
                                labelFor="profile-bio"
                            >
                                <textarea
                                    id="profile-bio"
                                    ref={(node) => { fieldRefs.current.bio = node; }}
                                    className={`input min-h-24 resize-y ${profileErrors.bio ? "input-invalid" : ""}`}
                                    maxLength={300}
                                    value={profile.bio}
                                    onChange={(event) => setProfileField("bio", event.target.value)}
                                    onBlur={() => blurProfileField("bio")}
                                    aria-invalid={profileErrors.bio ? "true" : undefined}
                                    aria-describedby={`profile-bio-counter${profileErrors.bio ? " profile-bio-error" : ""}`}
                                />
                                <p id="profile-bio-counter" className="mt-1 text-xs text-muted">
                                    {profile.bio.length}/300
                                </p>
                            </Field>
                        </div>
                        <Button
                            variant="primary"
                            className="mt-5"
                            type="submit"
                            disabled={savingProfile || !hasProfileChanges}
                            icon={Save}
                        >
                            {savingProfile
                                ? "Saving..."
                                : hasProfileChanges
                                    ? "Save profile"
                                    : "No changes to save"}
                        </Button>
                    </form>

                    <div className="card p-6">
                        <h3 className="flex items-center gap-2 font-bold text-heading">
                            <ShieldCheck className="h-5 w-5 text-steel-600" /> Consent history
                        </h3>
                        {consentData?.records?.length ? (
                            <div className="thin-scroll mt-4 max-h-64 space-y-2 overflow-y-auto">
                                {consentData.records.map((record) => (
                                    <div key={record._id} className="flex items-center justify-between rounded-xl bg-app px-3 py-2 text-xs">
                                        <span className="font-semibold text-slate-700">{record.type}</span>
                                        <span className={record.accepted ? "text-royal" : "text-danger"}>
                                            {record.accepted ? "Accepted" : "Withdrawn"} · {formatDateTime(record.createdAt)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-3 text-sm text-slate-600">No consent records yet.</p>
                        )}
                    </div>

                    <form onSubmit={submitRequest} className="card border-danger/30 p-6">
                        <h3 className="flex items-center gap-2 font-bold text-danger">
                            <Ban className="h-5 w-5" /> Account requests
                        </h3>
                        <p className="mt-2 text-sm text-slate-600">
                            Request account deactivation or data export. No data is deleted automatically —
                            an administrator reviews every request.
                        </p>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            <Field label="Request type">
                                <select className="input" value={requestType} onChange={(event) => setRequestType(event.target.value)}>
                                    <option value="deactivate">Deactivation</option>
                                    <option value="export">Data export</option>
                                    <option value="delete">Account deletion</option>
                                    <option value="other">Other</option>
                                </select>
                            </Field>
                            <Field label="Reason">
                                <input className="input" value={requestText} onChange={(event) => setRequestText(event.target.value)} placeholder="Optional details" />
                            </Field>
                        </div>
                        <Button variant="danger" className="mt-4" type="submit" icon={Trash2}>Submit request
                        </Button>
                        {requestType === "delete" && (
                            <p className="mt-2 text-xs text-danger">
                                An administrator will review this request. Your account is not deleted automatically.
                            </p>
                        )}
                    </form>
                </div>
            </main>
        </div>
    );
};

export default ProfilePage;

