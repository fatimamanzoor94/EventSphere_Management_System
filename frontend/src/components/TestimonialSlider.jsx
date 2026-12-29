import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import TestimonialCard from "./TestimonialCard";

const controlClass =
    "inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-royal shadow-card transition hover:bg-lavender hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet";

const TestimonialSlider = ({ items = [], header = null, className = "" }) => {
    const trackRef = useRef(null);

    const scroll = (direction) => {
        const node = trackRef.current;
        if (!node) return;
        const amount = node.clientWidth * (direction === "next" ? 0.9 : -0.9);
        node.scrollBy({ left: amount, behavior: "smooth" });
    };

    const controls = (
        <div className="flex shrink-0 items-center gap-2">
            <button
                type="button"
                onClick={() => scroll("prev")}
                aria-label="Previous testimonials"
                className={controlClass}
            >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
                type="button"
                onClick={() => scroll("next")}
                aria-label="Next testimonials"
                className={controlClass}
            >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
        </div>
    );

    return (
        <div className={className}>
            {header ? (
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0 flex-1">{header}</div>
                    {controls}
                </div>
            ) : (
                <div className="flex justify-end">{controls}</div>
            )}

            <div
                ref={trackRef}
                className="mt-8 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 thin-scroll"
            >
                {items.map((item, index) => (
                    <div
                        key={`${item.name}-${index}`}
                        className="w-[88%] shrink-0 snap-start sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)]"
                    >
                        <TestimonialCard
                            quote={item.quote}
                            name={item.name}
                            role={item.role}
                            tail={index % 2 === 0 ? "left" : "right"}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
};

export default TestimonialSlider;
