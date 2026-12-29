import { useEffect, useState } from "react";

const useDebouncedValue = (value, delay = 350) => {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => { const t = window.setTimeout(() => setDebounced(value), delay); return () => window.clearTimeout(t); }, [value, delay]);
    return debounced;
};
import { Link } from "react-router-dom";
import { ArrowRight, Building2, MapPin, Search, Store } from "lucide-react";

import { http } from "../../api/client";
import { useAsync } from "../../hooks/useAsync";
import Loading from "../../components/Loading";
import { EmptyState, ErrorState, Pagination } from "../../components/Ui";
import Button from "../../components/Button";

const ExhibitorsPage = () => {
    const [filters, setFilters] = useState({ search: "", category: "", page: 1 });
    const debouncedSearch = useDebouncedValue(filters.search, 350);
    const [draft, setDraft] = useState(filters);

    const query = new URLSearchParams({ page: String(filters.page), limit: "12" });
    if (debouncedSearch) query.set("search", debouncedSearch);
    if (filters.category) query.set("category", filters.category);

    const { data, loading, error, run } = useAsync(
        () => http.get(`/public/exhibitors?${query.toString()}`),
        [debouncedSearch, filters.category, filters.page]
    );

    const submit = (event) => {
        event.preventDefault();
        setFilters({ ...draft, page: 1 });
    };

    const clear = () => {
        const reset = { search: "", category: "", page: 1 };
        setDraft(reset);
        setFilters(reset);
    };

    const exhibitors = data?.exhibitors || [];

    return (
        <div className="bg-app">
            <div className="border-b border-line bg-white">
                <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                    <p className="text-sm font-bold uppercase tracking-wider text-steel-600">
                        Directory
                    </p>
                    <h1 className="section-title mt-2">Meet the exhibitors</h1>
                    <p className="mt-2 max-w-2xl text-slate-600">
                        Browse companies approved for published expos and explore what they offer.
                    </p>
                    <form onSubmit={submit} className="mt-7 flex flex-wrap gap-3">
                        <div className="relative min-w-56 flex-1">
                            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                            <input
                                className="input pl-9"
                                placeholder="Search companies, products or keywords…"
                                value={draft.search}
                                onChange={(event) =>
                                    setDraft((current) => ({
                                        ...current,
                                        search: event.target.value
                                    }))
                                }
                            />
                        </div>
                        <input
                            className="input max-w-56"
                            placeholder="Industry"
                            value={draft.category}
                            onChange={(event) =>
                                setDraft((current) => ({
                                    ...current,
                                    category: event.target.value
                                }))
                            }
                        />
                        <Button variant="primary" type="submit">Search</Button>
                        {(filters.search || filters.category) && (
                            <Button variant="secondary" type="button" onClick={clear}>
                                Clear
                            </Button>
                        )}
                    </form>
                </div>
            </div>

            <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                {loading ? (
                    <Loading label="Loading exhibitors…" />
                ) : error ? (
                    <ErrorState message={error.message} onRetry={run} />
                ) : exhibitors.length === 0 ? (
                    <div className="card">
                        <EmptyState
                            title="No exhibitors found"
                            description="Approved exhibitor profiles will appear here once they join a published expo."
                            icon={Store}
                        />
                    </div>
                ) : (
                    <>
                        <p className="mb-5 text-sm text-slate-600">{data.total} exhibitor(s)</p>
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {exhibitors.map((exhibitor) => (
                                <Link
                                    key={exhibitor._id}
                                    to={`/exhibitors/${exhibitor._id}`}
                                    className="card group flex h-full flex-col p-5 transition hover:-translate-y-1 hover:shadow-card"
                                >
                                    <div className="flex items-start gap-3">
                                        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-steel-100 text-steel-600">
                                            {exhibitor.logo ? (
                                                <img
                                                    src={exhibitor.logo}
                                                    alt=""
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <Building2 className="h-6 w-6" />
                                            )}
                                        </span>
                                        <div className="min-w-0">
                                            <h2 className="truncate font-bold text-heading">
                                                {exhibitor.companyName}
                                            </h2>
                                            <p className="text-xs font-semibold text-steel-600">
                                                {exhibitor.industry || "General"}
                                            </p>
                                        </div>
                                    </div>
                                    <p className="mt-4 line-clamp-3 flex-1 text-sm text-slate-600">
                                        {exhibitor.description}
                                    </p>
                                    {exhibitor.booth && (
                                        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-royal">
                                            <MapPin className="h-3.5 w-3.5" />
                                            Booth {exhibitor.booth.boothNumber} ·{" "}
                                            {exhibitor.booth.hall?.hallName}
                                        </p>
                                    )}
                                    <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-steel-600 group-hover:gap-2.5">
                                        View profile <ArrowRight className="h-4 w-4" />
                                    </p>
                                </Link>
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

export default ExhibitorsPage;