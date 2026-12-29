import { useEffect } from "react";

import { http } from "../../../api/client";
import { useAsync } from "../../../hooks/useAsync";
import { useAuth } from "../../../context/AuthContext";
import Loading from "../../../components/Loading";
import { ErrorState, Field, PageHeader } from "../../../components/Ui";

export const ExpoSelect = ({
    value,
    onChange,
    label = "Expo",
    includePlaceholder = true,
    autoSelectFirst = true,
    hideEmptyMessage = false,
    onExposLoaded,
    emptyMessage
}) => {
    const { data, loading, error, run } = useAsync(() => http.get("/expos/my-expos"), []);
    const expos = data?.expos || [];

    useEffect(() => {
        onExposLoaded?.(expos);
        const firstId = expos[0]?._id;
        if (autoSelectFirst && firstId && !value) onChange(firstId);
    }, [data, value, onChange, autoSelectFirst, onExposLoaded]);

    if (loading) return <Loading label="Loading your expos..." />;
    if (error) return <div className="card"><ErrorState message={friendlyError(error, "We could not load your expos.")} onRetry={run} /></div>;

    if (expos.length === 0) {
        if (hideEmptyMessage) return null;
        return (
            <div className="rounded-field border border-warning/40 bg-warning-soft p-4 text-sm text-heading">
                {emptyMessage ?? <>Create an expo first using the <strong>My expos</strong> tab.</>}
            </div>
        );
    }

    return (
        <Field label={label}>
            <select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
                {includePlaceholder && <option value="">Select an expo...</option>}
                {expos.map((expo) => (
                    <option key={expo._id} value={expo._id}>{expo.title}</option>
                ))}
            </select>
        </Field>
    );
};

const TECHNICAL_ERROR = /(mongoose|cast to|validation ?(error|failed)|validationerror|e11000|duplicate key|econn|enotfound|network error|timeout|stack|typeerror|referenceerror|cannot read|unexpected token|request failed with status code|internal server error|failed to fetch|json at position|is not valid json|sql|syntaxerror)/i;

/* Never show raw technical errors: server/network failures fall back to a
 * friendly sentence, while short user-facing validation messages pass through. */
export const friendlyError = (error, fallback = "Something went wrong. Please try again.") => {
    const status = Number(error?.status || error?.response?.status || 0);
    const raw = typeof error === "string" ? error : error?.message;
    const message = typeof raw === "string" ? raw.trim() : "";
    if (!message || message.length > 220) return fallback;
    if (!status || status >= 500 || TECHNICAL_ERROR.test(message)) return fallback;
    return message;
};

export const PanelIntro = ({ title, description, action }) => {
    const { role } = useAuth();

    return (
        <PageHeader
            eyebrow={`${role} workspace`}
            title={title}
            subtitle={description}
            actions={action}
        />
    );
};

export const ResponsiveTable = ({
    headers,
    children,
    minWidth = 700,
    caption,
    stickyHeader = false,
    maxHeight
}) => (
    <div
        className={`thin-scroll relative ${maxHeight ? "overflow-auto" : "overflow-x-auto"}`}
        style={maxHeight ? { maxHeight } : undefined}
    >
        <table className="w-full text-left" style={{ minWidth }}>
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead className="table-head">
                <tr>
                    {headers.map((header, index) => (
                        <th
                            key={typeof header === "string" || typeof header === "number" ? header : `col-${index}`}
                            scope="col"
                            className={`px-4 py-3.5${stickyHeader ? " sticky top-0 z-10 bg-lavender-100 shadow-[inset_0_-1px_0_0_var(--border)]" : ""}`}
                        >
                            {header}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody className="divide-y divide-line">{children}</tbody>
        </table>
    </div>
);