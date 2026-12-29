import { Building2 } from "lucide-react";
import { Modal, Field } from "../../../../components/Ui";
import Button from "../../../../components/Button";
import { HALL_STATUSES, HALL_RULES } from "./venueModel";

const HallModal = ({ expos = [], hallModal, errors, saving, requestClose, saveHall, fieldProps, setHallField, asText }) => {
    if (!hallModal) return null;
    return (
            <Modal
                open={Boolean(hallModal)}
                onClose={() => requestClose("hall")}
                title={hallModal?.mode === "edit" ? "Edit hall" : "Add hall"}
                description="Hall codes are unique within an expo."
                icon={Building2}
                size="lg"
                busy={saving}
                footer={
                    <>
                        {hallModal?.mode === "create" && (
                            <Button
                                variant="secondary"
                                loading={saving}
                                disabled={saving}
                                onClick={() => saveHall(true)}
                            >
                                Create &amp; add another
                            </Button>
                        )}
                        <Button
                            variant="primary"
                            loading={saving}
                            disabled={saving}
                            onClick={() => saveHall(false)}
                        >
                            {hallModal?.mode === "edit"
                                ? "Update hall"
                                : "Create hall"}
                        </Button>
                    </>
                }
            >
                {hallModal && (
                    <form
                        id="hall-form"
                        className="grid gap-4 sm:grid-cols-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            saveHall(false);
                        }}
                    >
                        <Field
                            label="Expo"
                            labelFor="hall-expo"
                            required
                            error={errors.expo}
                            errorId="expo-error"
                            className="sm:col-span-2"
                        >
                            <select
                                {...fieldProps("hall", "expo")}
                                value={hallModal.form.expo}
                                onChange={(event) =>
                                    setHallField("expo", event.target.value)
                                }
                                disabled={hallModal.mode === "edit"}
                            >
                                <option value="">Choose an expo…</option>
                                {expos.map((expo) => (
                                    <option key={expo._id} value={expo._id}>
                                        {expo.title}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field
                            label="Hall name"
                            labelFor="hall-hallName"
                            required
                            error={errors.hallName}
                            errorId="hallName-error"
                        >
                            <input
                                {...fieldProps("hall", "hallName")}
                                value={hallModal.form.hallName}
                                maxLength={HALL_RULES.nameMax}
                                placeholder="Main hall"
                                onChange={(event) =>
                                    setHallField("hallName", event.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="Hall code"
                            labelFor="hall-hallCode"
                            required
                            error={errors.hallCode}
                            errorId="hallCode-error"
                        >
                            <input
                                {...fieldProps("hall", "hallCode")}
                                value={hallModal.form.hallCode}
                                maxLength={HALL_RULES.codeMax}
                                placeholder="H1"
                                onChange={(event) =>
                                    setHallField(
                                        "hallCode",
                                        event.target.value.toUpperCase()
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Description"
                            labelFor="hall-description"
                            error={errors.description}
                            errorId="description-error"
                            hint={`${
                                asText(hallModal.form.description).length
                            }/${HALL_RULES.descriptionMax} characters`}
                            className="sm:col-span-2"
                        >
                            <textarea
                                {...fieldProps("hall", "description")}
                                value={hallModal.form.description}
                                maxLength={HALL_RULES.descriptionMax}
                                className={`input min-h-20 resize-y ${
                                    errors.description ? "border-danger" : ""
                                }`}
                                onChange={(event) =>
                                    setHallField(
                                        "description",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Total area (m²)"
                            labelFor="hall-totalArea"
                            required
                            error={errors.totalArea}
                            errorId="totalArea-error"
                        >
                            <input
                                {...fieldProps("hall", "totalArea")}
                                type="number"
                                min={HALL_RULES.areaMin}
                                max={HALL_RULES.areaMax}
                                value={hallModal.form.totalArea}
                                onChange={(event) =>
                                    setHallField("totalArea", event.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="Max booths"
                            labelFor="hall-maxBoothCapacity"
                            required
                            error={errors.maxBoothCapacity}
                            errorId="maxBoothCapacity-error"
                        >
                            <input
                                {...fieldProps("hall", "maxBoothCapacity")}
                                type="number"
                                min={HALL_RULES.capacityMin}
                                max={HALL_RULES.capacityMax}
                                value={hallModal.form.maxBoothCapacity}
                                onChange={(event) =>
                                    setHallField(
                                        "maxBoothCapacity",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Status"
                            labelFor="hall-status"
                            className="sm:col-span-2"
                        >
                            <select
                                id="hall-status"
                                className="input"
                                value={hallModal.form.status}
                                onChange={(event) =>
                                    setHallField("status", event.target.value)
                                }
                            >
                                {HALL_STATUSES.map((status) => (
                                    <option key={status} value={status}>
                                        {status}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </form>
                )}
            </Modal>
    );
};

export default HallModal;
