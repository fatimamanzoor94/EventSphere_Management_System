import { useRef, useState } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import Button from "../../../../components/Button";
import { MenuItem, VenueDropdownMenu } from "../venue/VenueMenu";

const SpeakerActions = ({ speaker, onEdit, onDelete, compact = false }) => {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef(null);

    const run = (action) => () => {
        setOpen(false);
        action?.();
    };

    return (
        <>
            <span ref={anchorRef} className="inline-flex">
                <Button
                    variant="icon-neutral"
                    size="icon"
                    icon={MoreHorizontal}
                    className={compact ? "!h-10 !w-10" : ""}
                    onClick={() => setOpen((value) => !value)}
                    title={`Actions for ${speaker?.fullName || "speaker"}`}
                    aria-label={`Actions for ${speaker?.fullName || "speaker"}`}
                    aria-haspopup="menu"
                    aria-expanded={open}
                />
            </span>

            <VenueDropdownMenu
                open={open}
                onClose={() => setOpen(false)}
                anchorRef={anchorRef}
                align="right"
                ariaLabel={`Actions for ${speaker?.fullName || "speaker"}`}
                className="w-48"
            >
                <MenuItem icon={Pencil} onClick={run(onEdit)}>
                    Edit speaker
                </MenuItem>
                <div className="my-1 h-px bg-line" role="separator" />
                <MenuItem icon={Trash2} danger onClick={run(onDelete)}>
                    Delete
                </MenuItem>
            </VenueDropdownMenu>
        </>
    );
};

export default SpeakerActions;
