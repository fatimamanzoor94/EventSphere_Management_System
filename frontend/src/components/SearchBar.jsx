import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CalendarDays, MapPin, Search as SearchIcon } from "lucide-react";

const SearchBar = ({ locations = [], className = "" }) => {
    const navigate = useNavigate();
    const [query, setQuery] = useState("");
    const [location, setLocation] = useState("");
    const [date, setDate] = useState("");

    const submit = (event) => {
        event.preventDefault();
        const params = new URLSearchParams();
        if (query.trim()) params.set("search", query.trim());
        if (location) params.set("city", location);
        if (date) params.set("date", date);
        navigate(`/expos${params.toString() ? `?${params.toString()}` : ""}`);
    };

    return (
        <form
            onSubmit={submit}
            className={`flex flex-col gap-2 rounded-full bg-white p-2 shadow-lift sm:flex-row sm:items-center ${className}`}
        >
            <label className="flex min-w-0 flex-1 items-center gap-2 px-3">
                <SearchIcon className="h-4 w-4 shrink-0 text-muted" />
                <input
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder='Try "Tech Expo Karachi"'
                    aria-label="Search expos"
                    className="w-full border-0 bg-transparent py-2 text-sm text-text outline-none placeholder:text-muted"
                />
            </label>

            <div className="hidden h-8 w-px bg-line sm:block" />

            <label className="flex items-center gap-2 px-3 sm:min-w-[150px]">
                <MapPin className="h-4 w-4 shrink-0 text-muted" />
                <select
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    aria-label="Location"
                    className="w-full border-0 bg-transparent py-2 text-sm text-text outline-none"
                >
                    <option value="">All Locations</option>
                    {locations.map((city) => (
                        <option key={city} value={city}>
                            {city}
                        </option>
                    ))}
                </select>
            </label>

            <div className="hidden h-8 w-px bg-line sm:block" />

            <label className="flex items-center gap-2 px-3 sm:min-w-[150px]">
                <CalendarDays className="h-4 w-4 shrink-0 text-muted" />
                <input
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    aria-label="Date"
                    className="w-full border-0 bg-transparent py-2 text-sm text-text outline-none"
                />
            </label>

            <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-grad-primary px-5 py-2.5 text-sm font-semibold text-white shadow-pill transition hover:brightness-105"
            >
                Search <ArrowRight className="h-4 w-4" />
            </button>
        </form>
    );
};

export default SearchBar;
