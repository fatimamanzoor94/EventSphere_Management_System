import { Store } from "lucide-react";
import { Modal, Field } from "../../../../components/Ui";
import Button from "../../../../components/Button";
import { BOOTH_FILTER_STATUSES, BOOTH_RULES, QUICK_FACILITIES } from "./venueModel";
import BoothFacilitiesBulk from "./BoothFacilitiesBulk";

const BoothModal = ({ boothModal, errors, saving, requestClose, saveBooth, fieldProps, setBoothField, setBoothModal, hallOptions, asText, formatPricePreview, formatAreaPreview, bulkItems, toggleFacility, removeFacility }) => {
    if (!boothModal) return null;
    return (
            <Modal
                open={Boolean(boothModal)}
                onClose={() => requestClose("booth")}
                title={
                    boothModal?.mode === "edit"
                        ? "Edit booth"
                        : boothModal?.bulk
                          ? "Bulk create booths"
                          : "Add booth"
                }
                description={
                    boothModal?.bulk
                        ? "Preview the generated booths before creating them."
                        : "Booth numbers and row/column pairs are unique per hall."
                }
                icon={Store}
                size="xl"
                busy={saving}
                footer={
                    <>
                        {boothModal?.mode === "create" && (
                            <Button
                                variant="secondary"
                                loading={saving}
                                disabled={saving}
                                onClick={() => saveBooth(true)}
                            >
                                Create &amp; add another
                            </Button>
                        )}
                        <Button
                            variant="primary"
                            loading={saving}
                            disabled={saving}
                            onClick={() => saveBooth(false)}
                        >
                            {boothModal?.mode === "edit"
                                ? "Update booth"
                                : boothModal?.bulk
                                  ? `Create ${bulkItems.length} booths`
                                  : "Create booth"}
                        </Button>
                    </>
                }
            >
                {boothModal && (
                    <form
                        id="booth-form"
                        className="grid gap-4 sm:grid-cols-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            saveBooth(false);
                        }}
                    >
                        <Field
                            label="Hall"
                            labelFor="booth-hall"
                            required
                            error={errors.hall}
                            errorId="hall-error"
                        >
                            <select
                                {...fieldProps("booth", "hall")}
                                value={boothModal.form.hall}
                                disabled={boothModal.mode === "edit"}
                                onChange={(event) =>
                                    setBoothField("hall", event.target.value)
                                }
                            >
                                <option value="">Choose a hall…</option>
                                {hallOptions.map((hall) => (
                                    <option key={hall._id} value={hall._id}>
                                        {hall.hallName} ({hall.hallCode})
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field
                            label="Booth number"
                            labelFor="booth-boothNumber"
                            required
                            error={errors.boothNumber}
                            errorId="boothNumber-error"
                        >
                            <input
                                {...fieldProps("booth", "boothNumber")}
                                value={boothModal.form.boothNumber}
                                maxLength={BOOTH_RULES.numberMax}
                                onChange={(event) =>
                                    setBoothField(
                                        "boothNumber",
                                        event.target.value.toUpperCase()
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Booth name"
                            labelFor="booth-boothName"
                            error={errors.boothName}
                            errorId="boothName-error"
                        >
                            <input
                                {...fieldProps("booth", "boothName")}
                                value={boothModal.form.boothName}
                                maxLength={BOOTH_RULES.nameMax}
                                onChange={(event) =>
                                    setBoothField(
                                        "boothName",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>
                        <Field label="Status" labelFor="booth-status">
                            <select
                                id="booth-status"
                                className="input"
                                value={boothModal.form.status}
                                onChange={(event) =>
                                    setBoothField("status", event.target.value)
                                }
                            >
                                {BOOTH_FILTER_STATUSES.map((status) => (
                                    <option key={status} value={status}>
                                        {status}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field
                            label="Description"
                            labelFor="booth-description"
                            error={errors.description}
                            errorId="description-error"
                            className="sm:col-span-2"
                            hint={`${
                                asText(boothModal.form.description).length
                            }/${BOOTH_RULES.descriptionMax} characters`}
                        >
                            <textarea
                                {...fieldProps("booth", "description")}
                                value={boothModal.form.description}
                                maxLength={BOOTH_RULES.descriptionMax}
                                className={`input min-h-16 resize-y ${
                                    errors.description ? "border-danger" : ""
                                }`}
                                onChange={(event) =>
                                    setBoothField(
                                        "description",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>

                        <Field
                            label="Price (PKR)"
                            labelFor="booth-price"
                            required
                            error={errors.price}
                            errorId="price-error"
                            hint={formatPricePreview(boothModal.form.price)}
                        >
                            <input
                                {...fieldProps("booth", "price")}
                                type="number"
                                min="0.01"
                                max={BOOTH_RULES.priceMax}
                                step="0.01"
                                value={boothModal.form.price}
                                onChange={(event) =>
                                    setBoothField("price", event.target.value)
                                }
                            />
                        </Field>
                        <div className="rounded-field border border-line bg-slate-50 p-3 text-sm">
                            <p className="eyebrow">Price preview</p>
                            <p className="mt-1 font-bold text-heading">
                                {formatPricePreview(boothModal.form.price)}
                            </p>
                        </div>

                        <Field
                            label="Width (m)"
                            labelFor="booth-width"
                            required
                            error={errors.width}
                            errorId="width-error"
                        >
                            <input
                                {...fieldProps("booth", "width")}
                                type="number"
                                min={BOOTH_RULES.dimensionMin}
                                max={BOOTH_RULES.dimensionMax}
                                value={boothModal.form.width}
                                onChange={(event) =>
                                    setBoothField("width", event.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="Length (m)"
                            labelFor="booth-length"
                            required
                            error={errors.length}
                            errorId="length-error"
                        >
                            <input
                                {...fieldProps("booth", "length")}
                                type="number"
                                min={BOOTH_RULES.dimensionMin}
                                max={BOOTH_RULES.dimensionMax}
                                value={boothModal.form.length}
                                onChange={(event) =>
                                    setBoothField("length", event.target.value)
                                }
                            />
                        </Field>
                        <p className="text-xs text-slate-600 sm:col-span-2">
                            Area preview:{" "}
                            {formatAreaPreview(
                                boothModal.form.width,
                                boothModal.form.length
                            )}
                        </p>

                        <Field
                            label="Row (A-Z)"
                            labelFor="booth-row"
                            required
                            error={errors.row}
                            errorId="row-error"
                        >
                            <input
                                {...fieldProps("booth", "row")}
                                value={boothModal.form.row}
                                maxLength={1}
                                onChange={(event) =>
                                    setBoothField(
                                        "row",
                                        event.target.value.toUpperCase()
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Column (1-100)"
                            labelFor="booth-column"
                            required
                            error={errors.column}
                            errorId="column-error"
                        >
                            <input
                                {...fieldProps("booth", "column")}
                                type="number"
                                min={BOOTH_RULES.columnMin}
                                max={BOOTH_RULES.columnMax}
                                value={boothModal.form.column}
                                onChange={(event) =>
                                    setBoothField("column", event.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="Map X"
                            labelFor="booth-x"
                            required
                            error={errors.position}
                            errorId="position-error"
                        >
                            <input
                                {...fieldProps("booth", "x")}
                                type="number"
                                min={BOOTH_RULES.mapMin}
                                value={boothModal.form.x}
                                onChange={(event) =>
                                    setBoothField("x", event.target.value)
                                }
                            />
                        </Field>
                        <Field label="Map Y" labelFor="booth-y" required>
                            <input
                                {...fieldProps("booth", "y")}
                                type="number"
                                min={BOOTH_RULES.mapMin}
                                value={boothModal.form.y}
                                onChange={(event) =>
                                    setBoothField("y", event.target.value)
                                }
                            />
                        </Field>
                        <Field label="Layout width" labelFor="booth-layoutWidth">
                            <input
                                id="booth-layoutWidth"
                                className="input"
                                type="number"
                                min="1"
                                max="500"
                                value={boothModal.form.layoutWidth}
                                onChange={(event) =>
                                    setBoothField(
                                        "layoutWidth",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>
                        <Field label="Layout height" labelFor="booth-layoutHeight">
                            <input
                                id="booth-layoutHeight"
                                className="input"
                                type="number"
                                min="1"
                                max="500"
                                value={boothModal.form.layoutHeight}
                                onChange={(event) =>
                                    setBoothField(
                                        "layoutHeight",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>

                        <BoothFacilitiesBulk boothModal={boothModal} errors={errors} setBoothModal={setBoothModal} setBoothField={setBoothField} fieldProps={fieldProps} formatPricePreview={formatPricePreview} bulkItems={bulkItems} toggleFacility={toggleFacility} removeFacility={removeFacility} />
                    </form>
                )}
            </Modal>
    );
};

export default BoothModal;
