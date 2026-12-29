import { useEffect, useState } from "react";

const useDebouncedValue = (value, delay = 350) => {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => { const t = window.setTimeout(() => setDebounced(value), delay); return () => window.clearTimeout(t); }, [value, delay]);
    return debounced;
};
import { Search, SlidersHorizontal, X } from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import ExpoCard from "../../components/ExpoCard";
import Loading from "../../components/Loading";
import { EmptyState, ErrorState, Pagination } from "../../components/Ui";
import Button from "../../components/Button";

const readFiltersFromUrl = () => {
    if (typeof window === "undefined") {
        return { search: "", category: "", city: "", date: "", page: 1 };
    }
    const params = new URLSearchParams(window.location.search);
    return {
        search: params.get("search") || params.get("q") || "",
        category: params.get("category") || "",
        city: params.get("city") || params.get("location") || "",
        date: params.get("date") || "",
        page: Number(params.get("page")) || 1
    };
};

const ExposPage = () => {
    const initialFilters = readFiltersFromUrl();
    const [filters, setFilters] = useState(initialFilters);
    const debouncedSearch = useDebouncedValue(filters.search, 350);
    const [draft, setDraft] = useState(initialFilters);

    const query = new URLSearchParams({
        page: String(filters.page),
        limit: "9"
    });

    Object.entries(filters).forEach(([key, value]) => {
        if (value && key !== "page") query.set(key, value);
    });

    const { data, loading, error, run } = useAsync(
        () => http.get(`/expos/search?${query.toString()}`),
        [debouncedSearch, filters.category, filters.city, filters.date, filters.page]
    );

    useEffect(() => {
        document.title = "Expos — EventSphere";
        return () => {
            document.title = "EventSphere: Expos, Exhibitors & Events";
        };
    }, []);

    const submit = (event) => {
        event.preventDefault();
        setFilters({ ...draft, page: 1 });
    };

    const clear = () => {
        const reset = { search: "", category: "", city: "", date: "", page: 1 };

        setFilters(reset);
    };

    const setField = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

    const expos = data?.expos || [];
    const hasFilters = Boolean(
        filters.search || filters.category || filters.city || filters.date
    );

    return (
        <div className="bg-app">
            <div className="border-b border-line bg-white">
                <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                    <p className="text-sm font-bold uppercase tracking-wider text-steel-600">
                        Discover
                    </p>
                    <h1 className="section-title mt-2">Find your next expo</h1>
                    <p className="mt-2 max-w-2xl text-slate-600">
                        Search published expos by name, industry, city or date.
                    </p>

                    <form
                        onSubmit={submit}
                        className="card mt-7 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5"
                    >
                        <div className="relative sm:col-span-2 lg:col-span-2">
                            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                            <input
                                aria-label="Search expos"
                                className="input pl-9"
                                placeholder="Search expos…"
                                value={draft.search}
                                onChange={(event) => setField("search", event.target.value)}
                            />
                        </div>
                        <input
                            aria-label="Category"
                            className="input"
                            placeholder="Category"
                            value={draft.category}
                            onChange={(event) => setField("category", event.target.value)}
                        />
                        <input
                            aria-label="City"
                            className="input"
                            placeholder="City"
                            value={draft.city}
                            onChange={(event) => setField("city", event.target.value)}
                        />
                        <input
                            aria-label="Date"
                            type="date"
                            className="input"
                            value={draft.date}
                            onChange={(event) => setField("date", event.target.value)}
                        />
                        <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
                            <Button variant="primary" className="flex-1 sm:flex-none" type="submit" icon={SlidersHorizontal}>Apply filters
                            </Button>
                            {hasFilters && (
                                <Button variant="secondary" type="button" onClick={clear} icon={X}>Clear
                                </Button>
                            )}
                        </div>
                    </form>
                </div>
            </div>

            <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                {loading ? (
                    <Loading label="Searching expos…" />
                ) : error ? (
                    <ErrorState message={error.message} onRetry={run} />
                ) : expos.length === 0 ? (
                    <div className="card">
                        <EmptyState
                            title="No expos match your filters"
                            description="Try a different search term or clear the filters to see all published expos."
                            action={
                                <Button variant="primary" type="button" onClick={clear}>
                                    Clear filters
                                </Button>
                            }
                        />
                    </div>
                ) : (
                    <>
                        <p className="mb-5 text-sm text-slate-600">
                            {data.pagination.totalExpos} expo
                            {data.pagination.totalExpos === 1 ? "" : "s"} found
                        </p>
                        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {expos.map((expo) => (
                                <ExpoCard key={expo._id} expo={expo} />
                            ))}
                        </div>
                        <div className="card mt-8">
                            <Pagination
                                pagination={data.pagination}
                                onPage={(page) =>
                                    setFilters((current) => ({ ...current, page }))
                                }
                            />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default ExposPage;
