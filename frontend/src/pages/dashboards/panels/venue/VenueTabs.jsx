import { useRef } from "react";
import { Link } from "react-router-dom";
import { Building2, Map, Store } from "lucide-react";

const tabs = [
    { id: "booths", label: "Booths", icon: Store },
    { id: "halls", label: "Halls", icon: Building2 }
];

const tabClass = (active) =>
    `inline-flex flex-1 items-center justify-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:flex-none ${
        active
            ? "bg-grad-primary text-white shadow-pill"
            : "text-muted hover:bg-ice hover:text-royal"
    }`;

const VenueTabs = ({ active = "booths", onChange, expoId = "" }) => {
    const refs = useRef([]);
    const floorPlanHref = `/dashboard?tab=floorplans${
        expoId ? `&expo=${encodeURIComponent(expoId)}` : ""
    }`;

    const handleKeyDown = (event, index) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
            return;
        }

        event.preventDefault();
        let next = index;

        if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = tabs.length - 1;

        refs.current[next]?.focus();
        onChange?.(tabs[next].id);
    };

    return (
        <div className="inline-flex w-full gap-1 rounded-full border border-line bg-white p-1 shadow-soft sm:w-auto">
            <div
                role="tablist"
                aria-label="Venue views"
                className="flex flex-1 gap-1"
            >
                {tabs.map((tab, index) => {
                    const Icon = tab.icon;
                    const selected = active === tab.id;
                    return (
                        <button
                            key={tab.id}
                            ref={(node) => {
                                refs.current[index] = node;
                            }}
                            type="button"
                            role="tab"
                            id={`venue-tab-${tab.id}`}
                            aria-selected={selected}
                            aria-controls={`venue-panel-${tab.id}`}
                            tabIndex={selected ? 0 : -1}
                            onClick={() => onChange?.(tab.id)}
                            onKeyDown={(event) => handleKeyDown(event, index)}
                            className={tabClass(selected)}
                        >
                            <Icon
                                className="h-4 w-4 shrink-0"
                                strokeWidth={1.75}
                                aria-hidden="true"
                            />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <Link
                to={floorPlanHref}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-muted transition-colors hover:bg-ice hover:text-royal sm:flex-none"
                title="Open the existing Floor plans page"
            >
                <Map
                    className="h-4 w-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                />
                Floor map
            </Link>
        </div>
    );
};

export default VenueTabs;
