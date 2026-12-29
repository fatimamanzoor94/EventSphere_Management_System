import { useRef, useState } from "react";
import {
    Ban,
    Copy,
    MoreHorizontal,
    Pencil,
    Trash2
} from "lucide-react";

import Button from "../../../../components/Button";
import { MenuItem, VenueDropdownMenu } from "../venue/VenueMenu";

const SessionActions = ({
    session,
    onEdit,
    onDuplicate,
    onCancel,
    onDelete,
    showQuickEdit = true,
    compact = false
}) => {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef(null);

    const run = (action) => () => {
        setOpen(false);
        action?.();
    };

    const canCancel =
        session?.status === "Scheduled" || session?.status === "Ongoing";

    return (
        <div className="flex items-center justify-end gap-1.5">
            {showQuickEdit && (
                <Button
                    variant="icon-edit"
                    size="icon"
                    icon={Pencil}
                    onClick={onEdit}
                    title={`Edit ${session?.title || "session"}`}
                    aria-label={`Edit ${session?.title || "session"}`}
                />
            )}

            <span ref={anchorRef} className="inline-flex">
                <Button
                    variant="icon-neutral"
                    size="icon"
                    icon={MoreHorizontal}
                    className={compact ? "!h-10 !w-10" : ""}
                    onClick={() => setOpen((value) => !value)}
                    title={`More actions for ${session?.title || "session"}`}
                    aria-label={`More actions for ${session?.title || "session"}`}
                    aria-haspopup="menu"
                    aria-expanded={open}
                />
            </span>

            <VenueDropdownMenu
                open={open}
                onClose={() => setOpen(false)}
                anchorRef={anchorRef}
                align="right"
                ariaLabel={`Actions for ${session?.title || "session"}`}
                className="w-52"
            >
                <MenuItem icon={Pencil} onClick={run(onEdit)}>
                    Edit session
                </MenuItem>
                <MenuItem icon={Copy} onClick={run(onDuplicate)}>
                    Duplicate
                </MenuItem>
                {canCancel && (
                    <MenuItem icon={Ban} onClick={run(onCancel)}>
                        Cancel session
                    </MenuItem>
                )}
                <div className="my-1 h-px bg-line" role="separator" />
                <MenuItem icon={Trash2} danger onClick={run(onDelete)}>
                    Delete
                </MenuItem>
            </VenueDropdownMenu>
        </div>
    );
};

export default SessionActions;
