import { Check, Copy, X } from "lucide-react";

import Button from "../../../../components/Button";
import { PortalOverlay } from "../../../../components/Ui";
import { formatDateTime } from "../../../../utils/format";
import {
    REDACTED_VALUE,
    buildMetadataView,
    entityTypeLabel,
    formatFieldValue,
    getActionMeta,
    hasMetadata,
    isComplexMetaValue,
    isPlainObject,
    metaLabel
} from "./activityUtils";

const renderValue = (value, key = "") => {
    if (value === REDACTED_VALUE) {
        return <span className="italic text-muted">Redacted</span>;
    }
    if (value === null || value === undefined || value === "") {
        return <span className="text-muted">—</span>;
    }
    if (isPlainObject(value)) {
        const entries = Object.entries(value);
        if (!entries.length) return <span className="text-muted">None</span>;
        return (
            <dl className="space-y-1.5">
                {entries.map(([childKey, childValue]) => (
                    <div
                        key={childKey}
                        className="grid grid-cols-[minmax(0,130px)_minmax(0,1fr)] gap-2"
                    >
                        <dt className="break-words text-xs text-muted">
                            {metaLabel(childKey)}
                        </dt>
                        <dd className="min-w-0 break-words text-xs text-text">
                            {renderValue(childValue, childKey)}
                        </dd>
                    </div>
                ))}
            </dl>
        );
    }
    if (Array.isArray(value)) {
        if (!value.length) return <span className="text-muted">None</span>;
        if (value.every((item) => item === null || typeof item !== "object")) {
            const visible = value.slice(0, 50);
            return (
                <div className="flex flex-wrap gap-1">
                    {visible.map((item, index) => (
                        <span
                            key={`${String(item)}-${index}`}
                            className="inline-flex max-w-full items-center rounded-full bg-bg-soft px-2 py-0.5 text-xs text-text"
                        >
                            <span className="break-all">
                                {key === "changed"
                                    ? metaLabel(item)
                                    : formatFieldValue(key, item)}
                            </span>
                        </span>
                    ))}
                    {value.length > visible.length && (
                        <span className="text-xs text-muted">
                            +{value.length - visible.length} more
                        </span>
                    )}
                </div>
            );
        }
        return (
            <pre className="thin-scroll max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-md bg-bg-soft p-2 font-mono text-[11px] text-text">
                {JSON.stringify(value, null, 2)}
            </pre>
        );
    }
    return <span className="break-words">{formatFieldValue(key, value)}</span>;
};

const ChangesTable = ({ changes }) => (
    <div className="overflow-hidden rounded-field border border-line">
        <table className="w-full table-fixed text-left text-xs">
            <thead className="table-head">
                <tr>
                    <th scope="col" className="w-[26%] px-3 py-2.5">Field</th>
                    <th scope="col" className="w-[37%] px-3 py-2.5">Before</th>
                    <th scope="col" className="w-[37%] px-3 py-2.5">After</th>
                </tr>
            </thead>
            <tbody className="divide-y divide-line">
                {changes.map((change) => (
                    <tr key={change.key} className="align-top">
                        <th
                            scope="row"
                            className="break-words px-3 py-2.5 text-left font-semibold text-heading"
                        >
                            {change.label}
                        </th>
                        <td className="min-w-0 break-words px-3 py-2.5 text-muted">
                            {renderValue(change.oldValue, change.key)}
                        </td>
                        <td className="min-w-0 break-words px-3 py-2.5 font-medium text-heading">
                            {renderValue(change.newValue, change.key)}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

const ActivityDetailsDrawer = ({ open, log, onClose, copiedId, onCopyEntityId }) => {
    if (!log) return null;

    const meta = getActionMeta(log.action);
    const actor = log.actor && typeof log.actor === "object" ? log.actor : null;
    const hasMeta = hasMetadata(log.metadata);
    const view = buildMetadataView(log.metadata);
    const entityLabel = entityTypeLabel(log.entityType);
    const isCopied = copiedId && copiedId === log.entityId;

    return (
        <PortalOverlay
            open={open}
            onClose={onClose}
            className="flex justify-end p-0 sm:p-3"
            contentClassName="flex h-full w-full max-w-xl animate-modal-in flex-col overflow-hidden border border-line bg-white shadow-lift sm:rounded-panel"
            role="dialog"
            ariaLabel={`Activity details: ${meta.label}`}
        >
            <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
                <div className="min-w-0">
                    <p className="eyebrow">{meta.category.label} activity</p>
                    <h2 className="mt-1 break-words text-lg font-bold text-heading">
                        {meta.label}
                    </h2>
                    <p className="mt-1 text-xs font-medium text-text">
                        {log.createdAt ? (
                            <time dateTime={log.createdAt}>{formatDateTime(log.createdAt)}</time>
                        ) : (
                            "—"
                        )}
                        <span className="font-normal text-muted"> · Asia/Karachi (PKT)</span>
                    </p>
                </div>
                <Button
                    variant="icon-neutral"
                    size="icon"
                    icon={X}
                    aria-label="Close activity details"
                    onClick={onClose}
                />
            </header>

            <div className="thin-scroll flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
                <section aria-label="Summary" className="space-y-3">
                    <div className="rounded-field border border-line bg-bg-soft/60 p-4">
                        <p className="eyebrow">Description</p>
                        <p className="mt-1.5 break-words text-sm leading-6 text-text">
                            {log.description || (
                                <span className="text-muted">No description recorded.</span>
                            )}
                        </p>
                    </div>

                    <dl className="grid gap-3 sm:grid-cols-2">
                        <div className="min-w-0 rounded-field border border-line p-3">
                            <dt className="field-label">Action</dt>
                            <dd className="mt-1 break-words text-sm font-semibold text-heading">
                                {meta.label}
                            </dd>
                            <dd className="mt-0.5 break-all font-mono text-[11px] text-muted">
                                {meta.raw || "—"}
                            </dd>
                        </div>

                        <div className="min-w-0 rounded-field border border-line p-3">
                            <dt className="field-label">Actor</dt>
                            <dd className="mt-1 break-words text-sm font-semibold text-heading">
                                {actor?.fullName || "System"}
                            </dd>
                            {actor?.email && (
                                <dd className="mt-0.5 break-all text-xs text-muted">
                                    {actor.email}
                                </dd>
                            )}
                            {actor?.role && (
                                <dd className="mt-1.5">
                                    <span className="inline-flex rounded-full bg-bg-soft px-2 py-0.5 text-[11px] font-semibold text-text">
                                        {actor.role}
                                    </span>
                                </dd>
                            )}
                        </div>

                        <div className="min-w-0 rounded-field border border-line p-3">
                            <dt className="field-label">Entity</dt>
                            <dd className="mt-1 text-sm font-semibold text-heading">
                                {entityLabel || (
                                    <span className="font-normal text-muted">No related entity</span>
                                )}
                            </dd>
                            {log.entityId && (
                                <dd className="mt-1.5 flex items-start gap-1.5">
                                    <code className="min-w-0 break-all rounded-md bg-bg-soft px-1.5 py-0.5 font-mono text-[11px] text-text">
                                        {log.entityId}
                                    </code>
                                    <button
                                        type="button"
                                        onClick={() => onCopyEntityId?.(log.entityId)}
                                        aria-label={
                                            isCopied
                                                ? "Entity ID copied"
                                                : `Copy full entity ID ${log.entityId}`
                                        }
                                        title={isCopied ? "Copied" : "Copy full ID"}
                                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-bg-soft hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet"
                                    >
                                        {isCopied ? (
                                            <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                                        ) : (
                                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                        )}
                                    </button>
                                </dd>
                            )}
                        </div>

                        <div className="min-w-0 rounded-field border border-line p-3">
                            <dt className="field-label">Recorded at</dt>
                            <dd className="mt-1 text-sm font-medium text-text">
                                {log.createdAt ? (
                                    <time dateTime={log.createdAt}>
                                        {formatDateTime(log.createdAt)}
                                    </time>
                                ) : (
                                    "—"
                                )}
                            </dd>
                            <dd className="mt-0.5 text-[11px] text-muted">
                                Stored when the action completed
                            </dd>
                        </div>
                    </dl>
                </section>

                <section aria-label="Metadata">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="panel-title">Metadata</h3>
                        {hasMeta && (
                            <span className="text-xs text-muted">
                                Sensitive fields are hidden
                            </span>
                        )}
                    </div>

                    {!hasMeta ? (
                        <p className="rounded-field border border-dashed border-line bg-bg-soft/50 px-4 py-5 text-sm text-muted">
                            No metadata recorded for this activity.
                        </p>
                    ) : view.empty ? (
                        <p className="rounded-field border border-dashed border-line bg-bg-soft/50 px-4 py-5 text-sm text-muted">
                            No displayable metadata was recorded for this activity.
                        </p>
                    ) : (
                        <div className="space-y-4">
                            {view.changes.length > 0 && (
                                <div>
                                    <h4 className="field-label mb-2">What changed</h4>
                                    <ChangesTable changes={view.changes} />
                                </div>
                            )}

                            {view.details.length > 0 && (
                                <dl className="grid gap-3 sm:grid-cols-2">
                                    {view.details.map((item) => (
                                        <div
                                            key={item.key}
                                            className={`min-w-0 rounded-field border border-line p-3 ${
                                                isComplexMetaValue(item.value) ? "sm:col-span-2" : ""
                                            }`}
                                        >
                                            <dt className="field-label">{item.label}</dt>
                                            <dd className="mt-1.5 break-words text-sm text-text">
                                                {renderValue(item.value, item.key)}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                        </div>
                    )}
                </section>
            </div>

            <footer className="flex shrink-0 justify-end border-t border-line px-4 py-3 sm:px-6">
                <Button variant="secondary" size="sm" onClick={onClose}>
                    Close
                </Button>
            </footer>
        </PortalOverlay>
    );
};

export default ActivityDetailsDrawer;
