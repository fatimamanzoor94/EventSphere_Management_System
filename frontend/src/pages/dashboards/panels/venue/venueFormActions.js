import { http } from "../../../../api/client";
import { isBookedStatus } from "./venueUtils";
import { buildVenueCsv, downloadCsv, firstErrorKey, formatAreaPreview, formatPricePreview, makeFacilities, normalizeFacilities, parseFacilitiesText, suggestNextBoothNumber, toBulkItems, validateHall, validateBooth, validateBulkBooth } from "./venueUtils";
import { asText, snapshot, hallToForm, boothToForm, suggestBoothNumber, buildBulkItems, serverFieldMap, emptyHall, emptyBooth } from "./venueModel";
import { friendlyError } from "../shared";

export function createVenueFormActions(ctx) {
    const { toast, fieldRefs, expoId, view, updateView, setExpoId, setSearchParams, hallModal, setHallModal, boothModal, setBoothModal, errors, setErrors, saving, setSaving,
        confirmDialog, setConfirmDialog, confirming, setConfirming, discardTarget, setDiscardTarget, exporting, setExporting, refreshing, setRefreshing,
        bulkBusy, setBulkBusy, selectedBoothIds, setSelectedBoothIds, hallFilters, setHallFilters, boothFilters, setBoothFilters,
        halls, booths, hallOptions, allBooths, refreshAll, clearSelection, removeFromSelection, boothViewMode, counts, totalHalls, activeHalls,
        boothPagination, hallPagination, expos, overview } = ctx;

    const bulkItems = boothModal?.bulk ? buildBulkItems(boothModal.form) : [];

    const fieldProps = (kind, name) => ({
        ref: (node) => {
            fieldRefs.current[`${kind}:${name}`] = node;
        },
        id: `${kind}-${name}`,
        name,
        className: `input${errors?.[name] ? " input-invalid" : ""}`,
        "aria-invalid": errors?.[name] ? "true" : undefined,
        "aria-describedby": errors?.[name] ? `${name}-error` : undefined
    });

    const focusFirstInvalid = (allErrors, kind) => {
        const firstKey = firstErrorKey(allErrors);
        if (!firstKey) return;
        const target = fieldRefs.current[`${kind}:${firstKey}`];
        target?.focus?.();
        target?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    };

    const applyServerErrors = (error) => {
        const validation = error?.validation;
        if (!validation) return;
        const mapped = {};

        if (Array.isArray(validation)) {
            validation.forEach((item) => {
                const field = item?.path || item?.field || item?.param;
                if (field && !mapped[field]) {
                    mapped[serverFieldMap[field] || field] =
                        item?.msg || item?.message || "Invalid value.";
                }
            });
        } else if (typeof validation === "object") {
            Object.entries(validation).forEach(([field, value]) => {
                const message = Array.isArray(value)
                    ? value[0]
                    : typeof value === "string"
                      ? value
                      : "Invalid value.";
                mapped[serverFieldMap[field] || field] = message;
            });
        }

        if (Object.keys(mapped).length) setErrors(mapped);
    };

    const setHallField = (field, value) => {
        setHallModal((current) =>
            current
                ? { ...current, form: { ...current.form, [field]: value } }
                : current
        );
        setErrors((current) =>
            current[field] ? { ...current, [field]: undefined } : current
        );
    };

    const setBoothField = (field, value) => {
        setBoothModal((current) =>
            current
                ? { ...current, form: { ...current.form, [field]: value } }
                : current
        );
        setErrors((current) =>
            current[field] ? { ...current, [field]: undefined } : current
        );
    };

    const toggleFacility = (name) => {
        const value = asText(name);
        if (!value) return;
        setBoothModal((current) => {
            if (!current) return current;
            const facilities = Array.isArray(current.form.facilities)
                ? current.form.facilities
                : [];
            if (facilities.includes(value)) return current;
            return {
                ...current,
                form: {
                    ...current.form,
                    facilities: [...facilities, value]
                }
            };
        });
        setErrors((current) =>
            current.facilities ? { ...current, facilities: undefined } : current
        );
    };

    const removeFacility = (name) => {
        setBoothModal((current) => {
            if (!current) return current;
            const facilities = Array.isArray(current.form.facilities)
                ? current.form.facilities
                : [];
            return {
                ...current,
                form: {
                    ...current.form,
                    facilities: facilities.filter((item) => item !== name)
                }
            };
        });
    };

    const isDirty = (kind) => {
        const modal = kind === "booth" ? boothModal : hallModal;
        if (!modal) return false;
        return (
            JSON.stringify(modal.form) !== JSON.stringify(modal.original)
        );
    };

    const closeModal = (kind) => {
        if (kind === "booth") setBoothModal(null);
        else setHallModal(null);
        setErrors({});
    };

    const requestClose = (kind) => {
        const modal = kind === "booth" ? boothModal : hallModal;
        if (!modal) return;
        if (isDirty(kind)) setDiscardTarget(kind);
        else closeModal(kind);
    };

    const confirmDiscard = () => {
        if (discardTarget) closeModal(discardTarget);
        setDiscardTarget(null);
    };

    const openHallCreate = () => {
        updateView("halls");
        const form = emptyHall(expoId || expos[0]?._id || "");
        setErrors({});
        setHallModal({
            mode: "create",
            form,
            original: snapshot(form),
            bulk: false,
            originalBulk: false
        });
    };

    const openHallEdit = (hall) => {
        const form = hallToForm(hall);
        setErrors({});
        setHallModal({
            mode: "edit",
            form,
            original: snapshot(form),
            bulk: false,
            originalBulk: false,
            id: hall._id
        });
    };

    const openBoothCreate = (source = null) => {
        updateView("booths");
        const sourceHall = source?.hall?._id || source?.hall || "";
        const scopedBooths = sourceHall
            ? allBooths.filter(
                  (booth) =>
                      String(booth.hall?._id || booth.hall) === String(sourceHall)
              )
            : allBooths;
        const suggested = suggestBoothNumber(scopedBooths);
        const base = source
            ? {
                  ...boothToForm(source),
                  boothNumber: suggested,
                  bulkStart: Number.parseInt(suggested, 10) + 1 || 1
              }
            : emptyBooth(boothFilters.hallId || hallOptions[0]?._id || "");

        setErrors({});
        setBoothModal({
            mode: "create",
            form: base,
            original: snapshot(base),
            bulk: false,
            originalBulk: false,
            expo: source?.expo?._id || source?.expo || ""
        });
    };

    const openBoothEdit = (booth) => {
        const form = boothToForm(booth);
        setErrors({});
        setBoothModal({
            mode: "edit",
            form,
            original: snapshot(form),
            bulk: false,
            originalBulk: false,
            id: booth._id,
            expo: booth.expo?._id || booth.expo || ""
        });
    };

    const expoForBooth = (form) => {
        const hall = hallOptions.find((item) => item._id === form.hall);

        return hall?.expo?._id || hall?.expo || boothModal?.expo || expoId;
    };

    const boothPayload = (form, expoValue, overrides = {}) => ({
        expo: expoValue,
        hall: form.hall,
        boothNumber: asText(overrides.boothNumber ?? form.boothNumber).toUpperCase(),
        boothName: asText(overrides.boothName ?? form.boothName),
        description: asText(overrides.description ?? form.description),
        price: Number(overrides.price ?? form.price),
        size: {
            width: Number(overrides.width ?? form.width),
            length: Number(overrides.length ?? form.length)
        },
        location: {
            row: asText(overrides.row ?? form.row).toUpperCase(),
            column: asText(overrides.column ?? form.column)
        },
        position: {
            x: Number(overrides.x ?? (overrides.position?.x ?? form.x)),
            y: Number(overrides.y ?? (overrides.position?.y ?? form.y))
        },
        layout: {
            width: Number(
                overrides.layoutWidth ??
                    (overrides.layout?.width ?? form.layoutWidth)
            ),
            height: Number(
                overrides.layoutHeight ??
                    (overrides.layout?.height ?? form.layoutHeight)
            ),
            shape: "rect"
        },
        facilities: overrides.facilities ?? form.facilities ?? [],
        status: overrides.status ?? form.status ?? "Available"
    });

    const saveHall = async (addAnother = false) => {
        if (!hallModal || saving) return;

        const editingHall =
            hallModal.mode === "edit"
                ? hallOptions.find((hall) => hall._id === hallModal.original._id)
                : null;
        const allErrors = validateHall(hallModal.form, {
            currentBoothCount: editingHall?.boothCount || 0
        });

        setErrors(allErrors);
        if (firstErrorKey(allErrors)) {
            focusFirstInvalid(allErrors, "hall");
            return;
        }

        setSaving(true);
        try {
            const payload = {
                ...hallModal.form,
                hallName: asText(hallModal.form.hallName),
                hallCode: asText(hallModal.form.hallCode).toUpperCase(),
                description: asText(hallModal.form.description),
                totalArea: Number(hallModal.form.totalArea),
                maxBoothCapacity: Number(hallModal.form.maxBoothCapacity)
            };

            if (hallModal.mode === "edit") {
                await http.put(`/halls/${hallModal.id}`, payload);
                toast.success("Hall updated.");
            } else {
                await http.post("/halls", payload);
                toast.success("Hall created.");
            }

            await refreshAll();

            if (addAnother) {
                const form = emptyHall(payload.expo);
                setHallModal({
                    mode: "create",
                    form,
                    original: snapshot(form),
                    bulk: false,
                    originalBulk: false
                });
            } else {
                setHallModal(null);
            }
            setErrors({});
        } catch (error) {
            toast.error(friendlyError(error, "Could not save this hall. Check the details and try again."));
            applyServerErrors(error);
        } finally {
            setSaving(false);
        }
    };

    const saveBooth = async (addAnother = false) => {
        if (!boothModal || saving) return;

        let allErrors = {};

        if (boothModal.bulk) {
            const count = Number.parseInt(boothModal.form.bulkCount, 10);
            if (!Number.isInteger(count) || count < 1 || count > 50) {
                allErrors.bulkCount = "Create between 1 and 50 booths.";
            }
            if (!asText(boothModal.form.hall)) {
                allErrors.hall = "Choose a hall.";
            }

            bulkItems.forEach((item, index) => {
                const itemErrors = validateBooth({
                    ...item,
                    hall: boothModal.form.hall
                });
                if (firstErrorKey(itemErrors)) {
                    allErrors.bulkCount = `Preview item ${index + 1}: ${
                        Object.values(itemErrors)[0]
                    }`;
                }
            });
        } else {
            allErrors = validateBooth(boothModal.form);
        }

        setErrors(allErrors);
        if (firstErrorKey(allErrors)) {
            focusFirstInvalid(allErrors, "booth");
            return;
        }

        setSaving(true);
        try {
            const expoValue = expoForBooth(boothModal.form);

            if (boothModal.bulk) {
                await http.post("/booths/bulk", {
                    expo: expoValue,
                    hall: boothModal.form.hall,
                    booths: bulkItems
                });
                toast.success(`${bulkItems.length} booths created.`);
            } else if (boothModal.mode === "edit") {
                await http.put(
                    `/booths/${boothModal.id}`,
                    boothPayload(boothModal.form, expoValue)
                );
                toast.success("Booth updated.");
            } else {
                await http.post(
                    "/booths",
                    boothPayload(boothModal.form, expoValue)
                );
                toast.success("Booth created.");
            }

            await refreshAll();

            if (addAnother) {
                const form = emptyBooth(boothModal.form.hall);
                setBoothModal({
                    mode: "create",
                    form,
                    original: snapshot(form),
                    bulk: false,
                    originalBulk: false
                });
            } else {
                setBoothModal(null);
            }
            setErrors({});
        } catch (error) {
            toast.error(friendlyError(error, "Could not save this booth. Check the details and try again."));
            applyServerErrors(error);
        } finally {
            setSaving(false);
        }
    };

    const requestDeleteHall = (hall) => {
        const count =
            overview.byHall.get(String(hall._id))?.total ??
            hall.boothCount ??
            0;
        const blocked = count > 0;

        setConfirmDialog({
            title: "Delete hall",
            message: blocked
                ? `"${hall.hallName}" still contains ${count} ${
                      count === 1 ? "booth" : "booths"
                  }. Remove or move ${
                      count === 1 ? "it" : "them"
                  } before deleting this hall.`
                : `Delete "${hall.hallName}"? This cannot be undone.`,
            confirmLabel: "Delete hall",
            danger: true,
            disabled: blocked,
            onConfirm: async () => {
                if (blocked) return;
                await http.delete(`/halls/${hall._id}`);
                toast.success("Hall deleted.");
                await refreshAll();
            }
        });
    };

    const requestDeleteBooth = (booth) => {
        const booked = isBookedStatus(booth.status);

        setConfirmDialog({
            title: "Delete booth",
            message: `Delete booth ${booth.boothNumber}?${
                booked
                    ? " This booth is currently booked; existing reservations may be affected."
                    : ""
            } This cannot be undone.`,
            confirmLabel: "Delete booth",
            danger: true,
            onConfirm: async () => {
                await http.delete(`/booths/${booth._id}`);
                toast.success("Booth deleted.");
                removeFromSelection(booth._id);
                await refreshAll();
            }
        });
    };

    return { openHallCreate, openHallEdit, openBoothCreate, openBoothEdit, fieldProps, setHallField, setBoothField, toggleFacility, removeFacility, isDirty, requestClose, confirmDiscard, bulkItems, saveHall, saveBooth, requestDeleteHall, requestDeleteBooth };
}
