import { X } from "lucide-react";
import { Field } from "../../../../components/Ui";
import { BOOTH_RULES, QUICK_FACILITIES } from "./venueModel";

const BoothFacilitiesBulk = ({ boothModal, errors, setBoothModal, setBoothField, fieldProps, formatPricePreview, bulkItems, toggleFacility, removeFacility }) => (
<>
                        <Field
                            label="Facilities"
                            error={errors.facilities}
                            errorId="facilities-error"
                            className="sm:col-span-2"
                            hint={`${
                                (boothModal.form.facilities || []).length
                            }/${BOOTH_RULES.facilitiesMax} selected`}
                        >
                            <div className="flex flex-wrap gap-1.5">
                                {(boothModal.form.facilities || []).map(
                                    (facility) => (
                                        <button
                                            key={facility}
                                            type="button"
                                            className="badge bg-ice text-deep-blue"
                                            onClick={() =>
                                                removeFacility(facility)
                                            }
                                            title={`Remove ${facility}`}
                                        >
                                            {facility}
                                            <X
                                                className="ml-1 h-3 w-3"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    )
                                )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                                {QUICK_FACILITIES.map((facility) => (
                                    <button
                                        key={facility}
                                        type="button"
                                        className="rounded-full border border-line px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                                        onClick={() => toggleFacility(facility)}
                                    >
                                        + {facility}
                                    </button>
                                ))}
                            </div>
                        </Field>

                        {boothModal.mode === "create" && (
                            <div className="rounded-field border border-line p-4 sm:col-span-2">
                                <label className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                                    <input
                                        type="checkbox"
                                        checked={boothModal.bulk}
                                        onChange={(event) =>
                                            setBoothModal((current) => ({
                                                ...current,
                                                bulk: event.target.checked
                                            }))
                                        }
                                    />
                                    Bulk create with preview
                                </label>
                                {boothModal.bulk && (
                                    <>
                                        <div className="grid gap-3 sm:grid-cols-3">
                                            <Field
                                                label="Start number"
                                                labelFor="booth-bulkStart"
                                            >
                                                <input
                                                    id="booth-bulkStart"
                                                    className="input"
                                                    type="number"
                                                    min="1"
                                                    value={
                                                        boothModal.form.bulkStart
                                                    }
                                                    onChange={(event) =>
                                                        setBoothField(
                                                            "bulkStart",
                                                            event.target.value
                                                        )
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                label="Count"
                                                labelFor="booth-bulkCount"
                                                error={errors.bulkCount}
                                                errorId="bulkCount-error"
                                            >
                                                <input
                                                    {...fieldProps(
                                                        "booth",
                                                        "bulkCount"
                                                    )}
                                                    type="number"
                                                    min="1"
                                                    max="50"
                                                    value={
                                                        boothModal.form.bulkCount
                                                    }
                                                    onChange={(event) =>
                                                        setBoothField(
                                                            "bulkCount",
                                                            event.target.value
                                                        )
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                label="Number prefix"
                                                labelFor="booth-bulkPrefix"
                                            >
                                                <input
                                                    id="booth-bulkPrefix"
                                                    className="input"
                                                    maxLength="4"
                                                    value={
                                                        boothModal.form
                                                            .bulkPrefix
                                                    }
                                                    onChange={(event) =>
                                                        setBoothField(
                                                            "bulkPrefix",
                                                            event.target.value.toUpperCase()
                                                        )
                                                    }
                                                />
                                            </Field>
                                        </div>
                                        <div className="thin-scroll mt-3 max-h-56 overflow-auto rounded-field border border-line">
                                            <table className="w-full text-left text-xs">
                                                <thead className="table-head">
                                                    <tr>
                                                        <th className="px-3 py-2">
                                                            Number
                                                        </th>
                                                        <th className="px-3 py-2">
                                                            Name
                                                        </th>
                                                        <th className="px-3 py-2">
                                                            Location
                                                        </th>
                                                        <th className="px-3 py-2">
                                                            Area
                                                        </th>
                                                        <th className="px-3 py-2">
                                                            Price
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-line">
                                                    {bulkItems.map((item) => (
                                                        <tr
                                                            key={
                                                                item.boothNumber
                                                            }
                                                        >
                                                            <td className="px-3 py-2 font-semibold">
                                                                {
                                                                    item.boothNumber
                                                                }
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                {item.boothName ||
                                                                    "—"}
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                Row{" "}
                                                                {
                                                                    item.location
                                                                        .row
                                                                }
                                                                , Col{" "}
                                                                {
                                                                    item.location
                                                                        .column
                                                                }
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                {item.size.width} ×{" "}
                                                                {item.size.length} m
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                {formatPricePreview(
                                                                    item.price
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

</>
);

export default BoothFacilitiesBulk;
