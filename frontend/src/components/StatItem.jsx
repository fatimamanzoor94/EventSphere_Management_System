import IconBadge from "./IconBadge";

const StatItem = ({ icon: Icon, value, label, className = "" }) => (
    <div className={`flex items-center gap-2.5 sm:gap-3 ${className}`}>
        <IconBadge icon={Icon} size="md" tone="soft" />
        <div className="min-w-0">
            <p className="text-2xl font-extrabold leading-none text-heading sm:text-[28px]">
                {typeof value === "number" ? value.toLocaleString() : value ?? "—"}
            </p>
            <p className="mt-1 break-words text-[10px] font-semibold uppercase leading-tight tracking-[0.04em] text-muted sm:text-[11px] sm:leading-normal sm:tracking-[0.08em]">
                {label}
            </p>
        </div>
    </div>
);

export default StatItem;
