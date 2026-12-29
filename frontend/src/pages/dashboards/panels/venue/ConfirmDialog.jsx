import { Modal } from "../../../../components/Ui";
import Button from "../../../../components/Button";

export const ConfirmDialog = ({
    open,
    title,
    message,
    confirmLabel,
    danger = false,
    disabled = false,
    busy = false,
    onClose,
    onConfirm
}) => (
    <Modal
        open={open}
        onClose={onClose}
        title={title}
        size="sm"
        busy={busy}
        footer={
            <Button
                variant={danger ? "danger" : "primary"}
                loading={busy}
                disabled={disabled || busy}
                onClick={onConfirm}
            >
                {confirmLabel}
            </Button>
        }
    >
        <p className="text-sm leading-relaxed text-slate-700">{message}</p>
    </Modal>
);

export default ConfirmDialog;
