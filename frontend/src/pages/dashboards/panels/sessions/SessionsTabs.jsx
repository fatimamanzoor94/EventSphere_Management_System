import { useRef } from "react";
import { CalendarRange, ListChecks, Users } from "lucide-react";

const tabs = [
    { id: "agenda", label: "Agenda", icon: CalendarRange },
    { id: "sessions", label: "Sessions", icon: ListChecks },
    { id: "speakers", label: "Speakers", icon: Users }
];

const tabClass = (active) =>
    `inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2 py-2 text-xs font-semibold transition-colors sm:flex-none sm:gap-2 sm:px-3 ${
        active
            ? "bg-grad-primary text-white shadow-pill"
            : "text-muted hover:bg-ice hover:text-royal"
    }`;

const SessionsTabs = ({ active = "agenda", onChange, counts = {} }) => {
    const refs = useRef([]);

    const handleKeyDown = (event, index) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
            return;
        }

        event.preventDefault();
        let next = index;

        if (event.key === "ArrowLeft") {
            next = (index - 1 + tabs.length) % tabs.length;
        }
        if (event.key === "ArrowRight") {
            next = (index + 1) % tabs.length;
        }
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = tabs.length - 1;

        refs.current[next]?.focus();
        onChange?.(tabs[next].id);
    };

    return (
        <div className="w-full rounded-full border border-line bg-white p-1 shadow-soft sm:w-auto sm:inline-flex">
            <div
                role="tablist"
                aria-label="Speakers and sessions views"
                className="flex min-w-0 flex-1 gap-1 sm:flex-none"
            >
                {tabs.map((tab, index) => {
                    const Icon = tab.icon;
                    const selected = active === tab.id;
                    const count = Number(counts[tab.id]) || 0;

                    return (
                        <button
                            key={tab.id}
                            ref={(node) => {
                                refs.current[index] = node;
                            }}
                            type="button"
                            role="tab"
                            id={`sessions-tab-${tab.id}`}
                            aria-selected={selected}
                            aria-controls={`sessions-panel-${tab.id}`}
                            aria-label={`${tab.label}, ${count} ${
                                tab.id === "speakers" ? "speakers" : "sessions"
                            }`}
                            tabIndex={selected ? 0 : -1}
                            onClick={() => onChange?.(tab.id)}
                            onKeyDown={(event) => handleKeyDown(event, index)}
                            className={tabClass(selected)}
                        >
                            <Icon
                                className="hidden h-4 w-4 shrink-0 sm:block"
                                strokeWidth={1.75}
                                aria-hidden="true"
                            />
                            <span className="truncate">{tab.label}</span>
                            <span
                                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                                    selected
                                        ? "bg-white/20 text-white"
                                        : "bg-bg-soft text-muted"
                                }`}
                            >
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default SessionsTabs;
