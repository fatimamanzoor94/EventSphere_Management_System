import StatItem from "./StatItem";

/* Compact stat card for dashboards and secondary marketing sections. */
const StatCard = ({ label, value, icon: Icon, className = "" }) => (
    <div
        className={`flex min-h-[104px] items-center rounded-card border border-line bg-white p-4 shadow-card ${className}`}
    >
        <StatItem icon={Icon} value={value} label={label} />
    </div>
);

export default StatCard;
