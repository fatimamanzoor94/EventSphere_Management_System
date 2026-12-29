import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import Button from "../components/Button";

const ToastContext = createContext(null);

const styles = {
    success: {
        icon: CheckCircle2,
        className: "border-l-success text-royal",
        iconClass: "bg-success-soft text-heading"
    },
    error: {
        icon: AlertCircle,
        className: "border-l-danger text-danger",
        iconClass: "bg-danger-soft text-heading"
    },
    info: {
        icon: Info,
        className: "border-l-steel-600 text-steel-600",
        iconClass: "bg-ice text-deep-blue"
    }
};

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const dismiss = useCallback((id) => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
    }, []);

    const notify = useCallback(
        (message, type = "info") => {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            setToasts((current) => [...current, { id, message, type }].slice(-4));
            window.setTimeout(() => dismiss(id), 5000);
        },
        [dismiss]
    );

    const value = useMemo(
        () => ({
            notify,
            success: (message) => notify(message, "success"),
            error: (message) => notify(message, "error"),
            info: (message) => notify(message, "info")
        }),
        [notify]
    );

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div className="fixed bottom-5 right-5 z-toast flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
                {toasts.map((toast) => {
                    const config = styles[toast.type] || styles.info;
                    const Icon = config.icon;

                    return (
                        <div
                            key={toast.id}
                            role="status"
                            className={`flex items-start gap-3 rounded-2xl border border-line border-l-4 bg-white px-4 py-3 text-sm shadow-lift ${config.className}`}
                        >
                            <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${config.iconClass}`}
                            >
                                <Icon className="h-4 w-4" strokeWidth={1.75} />
                            </span>
                            <span className="flex-1 pt-1 leading-relaxed">{toast.message}</span>
                            <Button variant="icon-neutral" size="icon" type="button" aria-label="Dismiss notification" onClick={() => dismiss(toast.id)} icon={X} />
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
};

export const useToast = () => {
    const context = useContext(ToastContext);

    if (!context) {
        throw new Error("useToast must be used inside a ToastProvider.");
    }

    return context;
};