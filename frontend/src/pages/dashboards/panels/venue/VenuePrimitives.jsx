import { useEffect, useRef } from "react";
import { Inbox } from "lucide-react";

export const Skeleton = ({ className = "" }) => (
    <span
        className={`block animate-pulse rounded-md bg-bg-soft ${className}`}
        aria-hidden="true"
    />
);

export const VenueEmpty = ({
    icon: Icon = Inbox,
    title = "Nothing here yet",
    description = "New items will appear here once they are available.",
    action
}) => (
    <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-lavender text-violet">
            <Icon className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
        </span>
        <h3 className="text-base font-semibold text-heading">{title}</h3>
        <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
        {action && <div className="mt-5">{action}</div>}
    </div>
);

export const SelectAllCheckbox = ({
    checked = false,
    indeterminate = false,
    onChange,
    label = "Select all on this page"
}) => {
    const ref = useRef(null);

    useEffect(() => {
        if (ref.current) ref.current.indeterminate = indeterminate;
    }, [indeterminate]);

    return (
        <input
            ref={ref}
            type="checkbox"
            className="h-4 w-4 cursor-pointer rounded border-line accent-violet"
            checked={checked}
            onChange={(event) => onChange?.(event.target.checked)}
            aria-label={label}
        />
    );
};

export const KpiSkeleton = ({ compact = false }) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) =>
            compact ? (
                <div key={`kpi-skeleton-${item}`} className="card flex items-start gap-3 p-4">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="mt-2 h-5 w-24" />
                        <Skeleton className="mt-2 h-3 w-32" />
                    </div>
                </div>
            ) : (
                <div key={`kpi-skeleton-${item}`} className="card min-h-[168px] p-5">
                    <div className="flex items-start justify-between">
                        <Skeleton className="h-10 w-10 rounded-xl" />
                        <Skeleton className="h-3 w-10" />
                    </div>
                    <Skeleton className="mt-6 h-3 w-24" />
                    <Skeleton className="mt-3 h-7 w-28" />
                    <Skeleton className="mt-3 h-3 w-40" />
                </div>
            )
        )}
    </div>
);

export const BoothListSkeleton = () => (
    <div className="card overflow-hidden">
        <div className="hidden md:block">
            <div className="table-head px-4 py-4">
                <Skeleton className="h-3 w-40" />
            </div>
            <div className="divide-y divide-line">
                {Array.from({ length: 6 }, (_, index) => (
                    <div
                        key={`booth-row-skeleton-${index}`}
                        className="flex items-center gap-4 px-4 py-4"
                    >
                        <Skeleton className="h-4 w-4" />
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-4 w-20" />
                        <Skeleton className="hidden h-4 w-36 lg:block" />
                        <Skeleton className="ml-auto h-4 w-16" />
                        <Skeleton className="h-6 w-20 rounded-full" />
                    </div>
                ))}
            </div>
        </div>
        <div className="space-y-3 p-4 md:hidden">
            {Array.from({ length: 3 }, (_, index) => (
                <div
                    key={`booth-card-skeleton-${index}`}
                    className="rounded-field border border-line p-4"
                >
                    <Skeleton className="h-5 w-20" />
                    <Skeleton className="mt-3 h-3 w-32" />
                    <Skeleton className="mt-4 h-3 w-full" />
                    <Skeleton className="mt-2 h-3 w-2/3" />
                </div>
            ))}
        </div>
    </div>
);

export const HallGridSkeleton = () => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
            <div key={`hall-skeleton-${index}`} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                    <Skeleton className="h-5 w-32" />
                    <Skeleton className="h-6 w-16 rounded-full" />
                </div>
                <Skeleton className="mt-3 h-3 w-40" />
                <Skeleton className="mt-6 h-3 w-28" />
                <Skeleton className="mt-3 h-2 w-full rounded-full" />
                <div className="mt-5 flex gap-3">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-3 w-20" />
                </div>
            </div>
        ))}
    </div>
);
