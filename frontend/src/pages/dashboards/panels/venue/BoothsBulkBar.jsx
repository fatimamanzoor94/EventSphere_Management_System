import { Ban, CheckCircle2, Trash2, X } from "lucide-react";
import Button from "../../../../components/Button";

const BoothsBulkBar = ({ selectedCount, bulkBusy, onBulkAction, onClearSelection }) => (
<>
            {selectedCount > 0 && (
                <div className="sticky bottom-4 z-20 mt-4 flex flex-wrap items-center gap-2 rounded-full border border-line bg-white px-4 py-3 shadow-lift">
                    <p
                        className="mr-auto flex items-center gap-2 text-xs font-semibold text-heading"
                        role="status"
                        aria-live="polite"
                    >
                        <span className="tabular-nums">
                            {selectedCount} selected
                        </span>
                        {bulkBusy && (
                            <span
                                className="h-3 w-3 animate-spin rounded-full border-2 border-violet border-r-transparent"
                                aria-hidden="true"
                            />
                        )}
                    </p>
                    <Button
                        variant="secondary"
                        size="sm"
                        icon={Ban}
                        disabled={bulkBusy}
                        onClick={() => onBulkAction?.("block")}
                    >
                        Block
                    </Button>
                    <Button
                        variant="secondary"
                        size="sm"
                        icon={CheckCircle2}
                        disabled={bulkBusy}
                        onClick={() => onBulkAction?.("unblock")}
                    >
                        Unblock
                    </Button>
                    <Button
                        variant="danger"
                        size="sm"
                        icon={Trash2}
                        disabled={bulkBusy}
                        onClick={() => onBulkAction?.("delete")}
                    >
                        Delete
                    </Button>
                    <Button
                        variant="subtle"
                        size="sm"
                        icon={X}
                        disabled={bulkBusy}
                        onClick={onClearSelection}
                    >
                        Clear
                    </Button>
                </div>
            )}

</>
);

export default BoothsBulkBar;
