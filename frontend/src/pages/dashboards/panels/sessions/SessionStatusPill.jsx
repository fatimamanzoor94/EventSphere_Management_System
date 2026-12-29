const statusStyles = {
    Scheduled: {
        classes: "bg-lavender text-royal",
        dot: "bg-violet",
        hint: "Session is scheduled on the agenda."
    },
    Ongoing: {
        classes: "bg-blue-soft text-deep-blue",
        dot: "bg-deep-blue",
        hint: "Session is currently taking place."
    },
    Completed: {
        classes: "bg-success-soft text-royal",
        dot: "bg-success",
        hint: "Session has finished."
    },
    Cancelled: {
        classes: "bg-danger-soft text-danger",
        dot: "bg-danger",
        hint: "Session was cancelled."
    }
};

const SessionStatusPill = ({ status = "Scheduled", className = "" }) => {
    const meta = statusStyles[status] || {
        classes: "bg-bg-soft text-muted",
        dot: "bg-muted",
        hint: "Session status."
    };

    return (
        <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${meta.classes} ${className}`}
            title={`${status || "Unknown"} \u2014 ${meta.hint}`}
        >
            <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`}
                aria-hidden="true"
            />
            {status || "Unknown"}
        </span>
    );
};

export default SessionStatusPill;
