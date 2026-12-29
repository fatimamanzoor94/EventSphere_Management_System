import { CalendarDays } from "lucide-react";

import Button from "../../../../components/Button";
import { Field, Modal } from "../../../../components/Ui";

const SessionFormModal = ({
    open,
    mode = "create",
    form,
    errors = {},
    speakers = [],
    registeredCount = 0,
    saving = false,
    onChange,
    onClose,
    onSubmit
}) => {
    const editing = mode === "edit";
    const title =
        mode === "duplicate"
            ? "Duplicate session"
            : editing
              ? "Edit session"
              : "Add session";
    const description =
        mode === "duplicate"
            ? "Review the copied details, then choose a new time if needed."
            : editing
              ? "Update the session details, speaker or schedule."
              : "Schedule a talk, panel or workshop for this expo.";

    const fieldProps = (name) => ({
        id: `session-${name}`,
        className: `input ${errors[name] ? "border-danger" : ""}`,
        "aria-invalid": errors[name] ? "true" : undefined,
        "aria-describedby": errors[name] ? `session-${name}-error` : undefined
    });

    const speakerOptions = speakers.filter(
        (speaker) => speaker.status === "Active"
    );
    const selectedSpeaker = form?.speaker || "";
    const selectedMissing =
        selectedSpeaker &&
        !speakerOptions.some((speaker) => speaker._id === selectedSpeaker);

    return (
        <Modal
            open={open}
            onClose={onClose}
            title={title}
            description={description}
            icon={CalendarDays}
            size="lg"
            busy={saving}
            footer={
                <Button
                    variant="primary"
                    type="submit"
                    form="session-form"
                    loading={saving}
                    disabled={saving}
                >
                    {editing ? "Save changes" : "Save session"}
                </Button>
            }
        >
            <form
                id="session-form"
                className="grid gap-4 sm:grid-cols-2"
                onSubmit={onSubmit}
            >
                <Field
                    label="Title"
                    labelFor="session-title"
                    required
                    error={errors.title}
                    errorId="session-title-error"
                    className="sm:col-span-2"
                >
                    <input
                        {...fieldProps("title")}
                        value={form?.title || ""}
                        maxLength={150}
                        placeholder="e.g. Designing for trust"
                        onChange={(event) =>
                            onChange?.("title", event.target.value)
                        }
                    />
                </Field>

                <Field
                    label="Speaker"
                    labelFor="session-speaker"
                    required
                    error={errors.speaker}
                    errorId="session-speaker-error"
                    hint="Only active speakers can present."
                >
                    <select
                        {...fieldProps("speaker")}
                        value={selectedSpeaker}
                        onChange={(event) =>
                            onChange?.("speaker", event.target.value)
                        }
                    >
                        <option value="">Choose a speaker…</option>
                        {selectedMissing && (
                            <option value={selectedSpeaker}>
                                Current speaker (inactive)
                            </option>
                        )}
                        {speakerOptions.map((speaker) => (
                            <option key={speaker._id} value={speaker._id}>
                                {speaker.fullName}
                            </option>
                        ))}
                    </select>
                </Field>

                <Field
                    label="Location / hall"
                    labelFor="session-location"
                    required
                    error={errors.location}
                    errorId="session-location-error"
                >
                    <input
                        {...fieldProps("location")}
                        value={form?.location || ""}
                        maxLength={150}
                        placeholder="e.g. Main hall"
                        onChange={(event) =>
                            onChange?.("location", event.target.value)
                        }
                    />
                </Field>

                <Field
                    label="Start"
                    labelFor="session-startTime"
                    required
                    error={errors.startTime}
                    errorId="session-startTime-error"
                >
                    <input
                        {...fieldProps("startTime")}
                        type="datetime-local"
                        value={form?.startTime || ""}
                        onChange={(event) =>
                            onChange?.("startTime", event.target.value)
                        }
                    />
                </Field>

                <Field
                    label="End"
                    labelFor="session-endTime"
                    required
                    error={errors.endTime}
                    errorId="session-endTime-error"
                >
                    <input
                        {...fieldProps("endTime")}
                        type="datetime-local"
                        value={form?.endTime || ""}
                        onChange={(event) =>
                            onChange?.("endTime", event.target.value)
                        }
                    />
                </Field>

                <Field
                    label="Capacity"
                    labelFor="session-capacity"
                    required
                    error={errors.capacity}
                    errorId="session-capacity-error"
                    hint={
                        editing && registeredCount > 0
                            ? `${registeredCount} registered; capacity cannot be lower than this.`
                            : "Maximum attendees for this session."
                    }
                >
                    <input
                        {...fieldProps("capacity")}
                        type="number"
                        min={Math.max(1, Number(registeredCount) || 1)}
                        value={form?.capacity ?? ""}
                        onChange={(event) =>
                            onChange?.("capacity", event.target.value)
                        }
                    />
                </Field>

                {editing && (
                    <Field
                        label="Status"
                        labelFor="session-status"
                        error={errors.status}
                        errorId="session-status-error"
                        hint="Cancelled sessions stay visible but are not bookable."
                    >
                        <select
                            {...fieldProps("status")}
                            value={form?.status || "Scheduled"}
                            onChange={(event) =>
                                onChange?.("status", event.target.value)
                            }
                        >
                            <option value="Scheduled">Scheduled</option>
                            <option value="Ongoing">Ongoing</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                        </select>
                    </Field>
                )}

                <Field
                    label="Topic"
                    labelFor="session-topic"
                    error={errors.topic}
                    errorId="session-topic-error"
                    hint="Optional; defaults to the title."
                    className="sm:col-span-2"
                >
                    <input
                        {...fieldProps("topic")}
                        value={form?.topic || ""}
                        maxLength={150}
                        placeholder="Short topic label"
                        onChange={(event) =>
                            onChange?.("topic", event.target.value)
                        }
                    />
                </Field>

                <Field
                    label="Description"
                    labelFor="session-description"
                    required
                    error={errors.description}
                    errorId="session-description-error"
                    className="sm:col-span-2"
                    hint={`${String(form?.description || "").length}/2000 characters`}
                >
                    <textarea
                        {...fieldProps("description")}
                        className={`input min-h-24 resize-y ${
                            errors.description ? "border-danger" : ""
                        }`}
                        value={form?.description || ""}
                        maxLength={2000}
                        placeholder="What will attendees learn or experience?"
                        onChange={(event) =>
                            onChange?.("description", event.target.value)
                        }
                    />
                </Field>
            </form>
        </Modal>
    );
};

export default SessionFormModal;
