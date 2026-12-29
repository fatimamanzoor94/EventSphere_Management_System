import { Loader2 } from "lucide-react";

const Loading = ({ label = "Loading…", fullPage = false, className = "" }) => (
    <div
        className={`flex flex-col items-center justify-center gap-3 text-slate-600 ${className} ${
            fullPage ? "min-h-[60vh]" : "min-h-[180px]"
        }`}
        role="status"
        aria-live="polite"
    >
        <Loader2 className="h-7 w-7 animate-spin text-steel-600" />
        <p className="text-sm font-medium text-current">{label}</p>
    </div>
);

export default Loading;
