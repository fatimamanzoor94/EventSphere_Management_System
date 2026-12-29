import { Sparkles } from "lucide-react";

/* Small lavender pill with a pink sparkle, used above marketing headings. */
const SectionBadge = ({ children, className = "" }) => (
    <span className={`section-badge ${className}`}>
        <Sparkles className="h-3.5 w-3.5 text-pink" strokeWidth={2} aria-hidden="true" />
        {children}
    </span>
);

export default SectionBadge;
