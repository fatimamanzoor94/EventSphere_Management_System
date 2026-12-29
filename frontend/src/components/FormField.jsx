import { cloneElement, isValidElement } from "react";
import { AlertCircle } from "lucide-react";

import { toMessageArray } from "../utils/validators";

/*
 * Reusable labelled form field with inline validation states.
 *
 * Usage:
 *   <FormField label="Full name" error={errors.fullName} required touched>
 *     {({ invalid, describedBy }) => (
 *       <input
 *         aria-invalid={invalid ? "true" : undefined}
 *         aria-describedby={describedBy}
 *         className={`input ${invalid ? "input-invalid" : ""}`}
 *       />
 *     )}
 *   </FormField>
 *
 * Children may also be a single element; aria-invalid / aria-describedby are
 * injected automatically in that case.
 */
const FormField = ({
    label,
    hint,
    error,
    required = false,
    touched = true,
    children,
    className = "",
    errorId,
    describedBy,
    labelFor,
    injectA11y = true,
    hintTone = "neutral"
}) => {
    const messages = touched ? toMessageArray(error).slice(0, 1) : [];
    const invalid = messages.length > 0;
    const resolvedErrorId =
        errorId || (label ? `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-error` : undefined);
    const resolvedDescribedBy =
        [describedBy, invalid ? resolvedErrorId : undefined].filter(Boolean).join(" ") || undefined;

    const renderedChildren =
        typeof children === "function"
            ? children({
                  invalid,
                  messages,
                  errorId: resolvedErrorId,
                  describedBy: resolvedDescribedBy
              })
            : children;

    let content = renderedChildren;

    if (
        injectA11y &&
        typeof children !== "function" &&
        isValidElement(renderedChildren)
    ) {
        const existingDescribedBy = renderedChildren.props["aria-describedby"];

        content = cloneElement(renderedChildren, {
            "aria-invalid": invalid ? "true" : undefined,
            "aria-describedby":
                [existingDescribedBy, resolvedDescribedBy].filter(Boolean).join(" ") || undefined
        });
    }

    return (
        <div className={`form-field ${className}`.trim()}>
            {label && (
                <label className="label" htmlFor={labelFor}>
                    {label}
                    {required && <span className="ml-0.5 text-danger">*</span>}
                </label>
            )}

            {content}

            {hint && (
                <div
                    className={`form-field__hint ${hintTone === "warning" ? "form-field__hint-warning" : ""}`.trim()}
                >
                    {hint}
                </div>
            )}

            <div className={`field-error-wrap ${invalid ? "is-visible" : ""}`}>
                <p
                    id={resolvedErrorId}
                    className="field-error"
                    role={invalid ? "alert" : undefined}
                    aria-live="polite"
                >
                    {invalid && <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{messages[0]}</span>
                </p>
            </div>
        </div>
    );
};

export default FormField;
