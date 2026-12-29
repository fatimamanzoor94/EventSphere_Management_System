import { Mic2 } from "lucide-react";

import Button from "../../../../components/Button";
import { Field, Modal } from "../../../../components/Ui";

const asList = (value) =>
    String(value || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

export const expertiseToInput = (value) =>
    Array.isArray(value) ? value.join(", ") : String(value || "");

export const inputToExpertise = asList;

const SpeakerFormModal = ({
    open,
    mode = "create",
    form,
    errors = {},
    saving = false,
    onChange,
    onClose,
    onSubmit
}) => {
    const editing = mode === "edit";
    const bioLength = String(form?.bio || "").length;

    const fieldProps = (name) => ({
        id: `speaker-${name}`,
        className: `input ${errors[name] ? "border-danger" : ""}`,
        "aria-invalid": errors[name] ? "true" : undefined,
        "aria-describedby": errors[name] ? `speaker-${name}-error` : undefined
    });

    return (
        <Modal
            open={open}
            onClose={onClose}
            title={editing ? "Edit speaker" : "Add speaker"}
            description={
                editing
                    ? "Update this speaker's profile and availability."
                    : "Add a presenter to this expo so they can be assigned to sessions."
            }
            icon={Mic2}
            size="lg"
            busy={saving}
            footer={
                <Button
                    variant="primary"
                    type="submit"
                    form="speaker-form"
                    loading={saving}
                    disabled={saving}
                >
                    {editing ? "Save changes" : "Add speaker"}
                </Button>
            }
        >
            <form
                id="speaker-form"
                className="grid gap-4 sm:grid-cols-2"
                onSubmit={onSubmit}
            >
                <Field
                    label="Full name"
                    labelFor="speaker-fullName"
                    required
                    error={errors.fullName}
                    errorId="speaker-fullName-error"
                >
                    <input
                        {...fieldProps("fullName")}
                        value={form?.fullName || ""}
                        maxLength={100}
                        placeholder="e.g. Ayesha Khan"
                        onChange={(event) =>
                            onChange?.("fullName", event.target.value)
                        }
                    />
                </Field>

                <Field
                    label="Designation"
                    labelFor="speaker-designation"
                    required
                    error={errors.designation}
                    errorId="speaker-designation-error"
                >
                    <input
                        {...fieldProps("designation")}
                        value={form?.designation || ""}
                        maxLength={100}
                        placeholder="e.g. Product Lead"
                        onChange={(event) =>
                            onChange?.("designation", event.target.value)
                        }
                    />
                </Field>

                <Field
                    label="Organization"
                    labelFor="speaker-organization"
                    error={errors.organization}
                    errorId="speaker-organization-error"
                >
                    <input
                        {...fieldProps("organization")}
                        value={form?.organization || ""}
                        maxLength={150}
                        placeholder="Company or institution"
                        onChange={(event) =>
                            onChange?.("organization", event.target.value)
                        }
                    />
                </Field>

                <Field
                    label="Email"
                    labelFor="speaker-email"
                    required={!editing}
                    error={errors.email}
                    errorId="speaker-email-error"
                    hint={
                        editing
                            ? "Leave blank to keep the stored email address."
                            : "Used for speaker communication."
                    }
                >
                    <input
                        {...fieldProps("email")}
                        type="email"
                        value={form?.email || ""}
                        placeholder="name@example.com"
                        onChange={(event) =>
                            onChange?.("email", event.target.value)
                        }
                    />
                </Field>

                {editing && (
                    <Field
                        label="Status"
                        labelFor="speaker-status"
                        error={errors.status}
                        errorId="speaker-status-error"
                        hint="Inactive speakers cannot be assigned to sessions."
                    >
                        <select
                            {...fieldProps("status")}
                            value={form?.status || "Active"}
                            onChange={(event) =>
                                onChange?.("status", event.target.value)
                            }
                        >
                            <option value="Active">Active</option>
                            <option value="Inactive">Inactive</option>
                        </select>
                    </Field>
                )}

                <Field
                    label="Expertise"
                    labelFor="speaker-expertise"
                    hint="Comma separated, e.g. AI, product strategy"
                    className="sm:col-span-2"
                >
                    <input
                        {...fieldProps("expertise")}
                        value={form?.expertise || ""}
                        placeholder="Topic areas this speaker covers"
                        onChange={(event) =>
                            onChange?.("expertise", event.target.value)
                        }
                    />
                </Field>

                <Field
                    label="Bio"
                    labelFor="speaker-bio"
                    hint={`${bioLength}/1000 characters`}
                    className="sm:col-span-2"
                >
                    <textarea
                        {...fieldProps("bio")}
                        className={`input min-h-24 resize-y ${
                            errors.bio ? "border-danger" : ""
                        }`}
                        value={form?.bio || ""}
                        maxLength={1000}
                        placeholder="A short introduction for the agenda."
                        onChange={(event) =>
                            onChange?.("bio", event.target.value)
                        }
                    />
                </Field>
            </form>
        </Modal>
    );
};

export default SpeakerFormModal;
