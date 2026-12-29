import { useRef, useState } from "react";
import {
    Ban,
    CheckCircle2,
    Copy,
    MoreHorizontal,
    Pencil,
    Trash2
} from "lucide-react";

import Button from "../../../../components/Button";
import { MenuItem, VenueDropdownMenu } from "./VenueMenu";
import { isBlockedStatus } from "./venueUtils";

const BoothActions = ({
    booth,
    onEdit,
    onBlock,
    onDuplicate,
    onDelete,
    showQuickEdit = true,
    compact = false
}) => {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef(null);
    const blocked = isBlockedStatus(booth?.status);
    const number = booth?.boothNumber || "booth";
    const sizeClass = compact ? "!h-8 !w-8" : "";

    const run = (action) => {
        setOpen(false);
        action?.();
    };

    return (
        <div className="flex items-center justify-end gap-1">
            {showQuickEdit && (
                <Button
                    variant="icon-edit"
                    size="icon"
                    icon={Pencil}
                    className={sizeClass}
                    title={`Edit booth ${number}`}
                    aria-label={`Edit booth ${number}`}
                    onClick={onEdit}
                />
            )}

            <span ref={anchorRef} className="inline-flex">
                <Button
                    variant="icon-neutral"
                    size="icon"
                    icon={MoreHorizontal}
                    className={sizeClass}
                    title={`Actions for booth ${number}`}
                    aria-label={`Actions for booth ${number}`}
                    aria-haspopup="menu"
                    aria-expanded={open}
                    onClick={() => setOpen((value) => !value)}
                />
            </span>

            <VenueDropdownMenu
                open={open}
                onClose={() => setOpen(false)}
                anchorRef={anchorRef}
                align="right"
                ariaLabel={`Actions for booth ${number}`}
                className="w-48"
            >
                <MenuItem icon={Pencil} onClick={() => run(onEdit)}>
                    Edit
                </MenuItem>
                <MenuItem
                    icon={blocked ? CheckCircle2 : Ban}
                    onClick={() => run(onBlock)}
                >
                    {blocked ? "Unblock" : "Block"}
                </MenuItem>
                <MenuItem icon={Copy} onClick={() => run(onDuplicate)}>
                    Duplicate
                </MenuItem>
                <MenuItem
                    icon={Trash2}
                    danger
                    onClick={() => run(onDelete)}
                >
                    Delete
                </MenuItem>
            </VenueDropdownMenu>
        </div>
    );
};

export default BoothActions;
