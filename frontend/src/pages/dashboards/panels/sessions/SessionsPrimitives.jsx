import { Skeleton } from "../venue/VenuePrimitives";

export const SessionTableSkeleton = () => (
    <div className="card overflow-hidden" aria-hidden="true">
        <div className="hidden md:block">
            <div className="table-head flex items-center gap-4 px-4 py-4">
                <Skeleton className="h-3 w-40" />
                <Skeleton className="ml-auto h-3 w-24" />
            </div>
            <div className="divide-y divide-line">
                {Array.from({ length: 6 }, (_, index) => (
                    <div
                        key={`session-row-skeleton-${index}`}
                        className="flex items-center gap-4 px-4 py-4"
                    >
                        <div className="min-w-0 flex-1">
                            <Skeleton className="h-4 w-48 max-w-full" />
                            <Skeleton className="mt-2 h-3 w-64 max-w-full" />
                        </div>
                        <Skeleton className="hidden h-4 w-28 lg:block" />
                        <Skeleton className="hidden h-4 w-24 lg:block" />
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-6 w-20 rounded-full" />
                        <Skeleton className="h-7 w-16 rounded-full" />
                    </div>
                ))}
            </div>
        </div>
        <div className="space-y-3 p-4 md:hidden">
            {Array.from({ length: 3 }, (_, index) => (
                <div
                    key={`session-card-skeleton-${index}`}
                    className="rounded-field border border-line p-4"
                >
                    <div className="flex items-start justify-between gap-3">
                        <Skeleton className="h-5 w-40 max-w-full" />
                        <Skeleton className="h-6 w-20 rounded-full" />
                    </div>
                    <Skeleton className="mt-3 h-3 w-52 max-w-full" />
                    <Skeleton className="mt-3 h-3 w-36" />
                    <Skeleton className="mt-4 h-2 w-full rounded-full" />
                </div>
            ))}
        </div>
    </div>
);

export const AgendaSkeleton = () => (
    <div className="space-y-5" aria-hidden="true">
        {[0, 1].map((group) => (
            <section key={`agenda-skeleton-day-${group}`} className="card p-5">
                <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <div className="mt-5 space-y-4">
                    {[0, 1, 2].map((item) => (
                        <div
                            key={`agenda-skeleton-item-${group}-${item}`}
                            className="flex gap-4"
                        >
                            <div className="w-20 shrink-0">
                                <Skeleton className="h-3 w-16" />
                                <Skeleton className="mt-2 h-3 w-12" />
                            </div>
                            <div className="min-w-0 flex-1 rounded-field border border-line p-4">
                                <div className="flex items-start justify-between gap-3">
                                    <Skeleton className="h-4 w-52 max-w-full" />
                                    <Skeleton className="h-6 w-20 rounded-full" />
                                </div>
                                <Skeleton className="mt-3 h-3 w-40" />
                                <Skeleton className="mt-3 h-3 w-64 max-w-full" />
                                <Skeleton className="mt-4 h-2 w-full rounded-full" />
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        ))}
    </div>
);

export const SpeakerGridSkeleton = () => (
    <div
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        aria-hidden="true"
    >
        {Array.from({ length: 6 }, (_, index) => (
            <div
                key={`speaker-skeleton-${index}`}
                className="card flex h-full flex-col p-5"
            >
                <div className="flex items-start gap-3">
                    <Skeleton className="h-14 w-14 rounded-full" />
                    <div className="min-w-0 flex-1">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="mt-2 h-3 w-44 max-w-full" />
                    </div>
                </div>
                <Skeleton className="mt-4 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-2/3" />
                <div className="mt-4 flex gap-2">
                    <Skeleton className="h-6 w-16 rounded-full" />
                    <Skeleton className="h-6 w-20 rounded-full" />
                </div>
            </div>
        ))}
    </div>
);
