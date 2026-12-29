import Loading from "./Loading";
import StatItem from "./StatItem";
import { ErrorState } from "./Ui";

/*
 * Floating white stats bar. Every value is supplied by the real public stats
 * endpoint; no decorative or invented numbers are used here.
 */
const StatsStrip = ({ items = [], loading = false, error = null, onRetry, className = "" }) => (
    <div
        className={`relative z-20 mx-auto w-full max-w-[1200px] overflow-hidden rounded-[24px] border border-line bg-white shadow-card ${className}`}
    >
        {loading ? (
            <div className="px-6 py-8 text-center text-sm text-muted">
                <Loading label="Loading live figures…" />
            </div>
        ) : error ? (
            <ErrorState message={error.message} onRetry={onRetry} />
        ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4">
                {items.map((item, index) => (
                    <div
                        key={item.label}
                        className={`min-w-0 px-3 py-4 sm:px-6 sm:py-5 ${
                            index < 2 ? "border-b border-line lg:border-b-0" : ""
                        } ${
                            index % 2 === 0 ? "border-r border-line" : "border-r-0"
                        } ${index < 3 ? "lg:border-r lg:border-line" : "lg:border-r-0"}`}
                    >
                        <StatItem {...item} />
                    </div>
                ))}
            </div>
        )}
    </div>
);

export default StatsStrip;
