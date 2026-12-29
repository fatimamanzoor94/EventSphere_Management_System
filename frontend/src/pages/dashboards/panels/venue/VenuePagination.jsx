import { ChevronLeft, ChevronRight } from "lucide-react";

import Button from "../../../../components/Button";
import { PAGE_SIZES } from "../../../../utils/venue";
import { pageNumbers, pageRange } from "./venueUtils";

const VenuePagination = ({
    pagination,
    limit,
    onLimit,
    onPage,
    itemLabel = "booths",
    className = ""
}) => {
    const total = Number(pagination?.total) || 0;
    const currentPage = Number(pagination?.currentPage) || 1;
    const totalPages = Math.max(1, Number(pagination?.totalPages) || 1);
    const { from, to } = pageRange(pagination, limit);

    if (total === 0) return null;

    return (
        <div
            className={`flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${className}`}
        >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <p className="text-xs text-muted">
                    Showing{" "}
                    <span className="font-semibold tabular-nums text-text">
                        {from}
                    </span>{" "}
                    to{" "}
                    <span className="font-semibold tabular-nums text-text">
                        {to}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold tabular-nums text-text">
                        {total}
                    </span>{" "}
                    {itemLabel}
                </p>
                {onLimit && (
                    <label className="flex items-center gap-2 text-xs text-muted">
                        <span className="hidden sm:inline">Rows per page</span>
                        <select
                            className="pill-input !h-8 !py-0 !text-xs"
                            value={limit}
                            onChange={(event) =>
                                onLimit(Number(event.target.value))
                            }
                            aria-label="Rows per page"
                        >
                            {PAGE_SIZES.map((size) => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
                <Button
                    variant="secondary"
                    size="sm"
                    icon={ChevronLeft}
                    disabled={currentPage <= 1}
                    onClick={() => onPage(currentPage - 1)}
                    aria-label="Previous page"
                >
                    Previous
                </Button>

                <div className="hidden items-center gap-1 sm:flex">
                    {pageNumbers(currentPage, totalPages).map((page, index) =>
                        page === "ellipsis" ? (
                            <span
                                key={`page-ellipsis-${index}`}
                                className="px-1 text-xs text-muted"
                                aria-hidden="true"
                            >
                                …
                            </span>
                        ) : (
                            <button
                                key={`page-${page}`}
                                type="button"
                                onClick={() => onPage(page)}
                                aria-label={`Go to page ${page}`}
                                aria-current={
                                    page === currentPage ? "page" : undefined
                                }
                                className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-xs font-semibold tabular-nums transition-colors ${
                                    page === currentPage
                                        ? "bg-grad-primary text-white shadow-pill"
                                        : "text-muted hover:bg-ice hover:text-royal"
                                }`}
                            >
                                {page}
                            </button>
                        )
                    )}
                </div>

                <p className="text-xs text-muted sm:hidden">
                    Page{" "}
                    <span className="font-semibold tabular-nums text-text">
                        {currentPage}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold tabular-nums text-text">
                        {totalPages}
                    </span>
                </p>

                <Button
                    variant="secondary"
                    size="sm"
                    icon={ChevronRight}
                    iconPosition="right"
                    disabled={currentPage >= totalPages}
                    onClick={() => onPage(currentPage + 1)}
                    aria-label="Next page"
                >
                    Next
                </Button>
            </div>
        </div>
    );
};

export default VenuePagination;
