import { Component, useEffect, useRef, useState } from "react";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from "recharts";
import { AlertCircle, Inbox } from "lucide-react";

import {
    CHART_SERIES_COLOR,
    CHART_STYLE,
    chartAnimation,
    chartTooltipContentStyle,
    chartTooltipItemStyle,
    chartTooltipLabelStyle,
    getSeriesColor,
    getStatusColor
} from "../../../theme/chartTheme";
import {
    buildIntegerTicks,
    getBarTickLayout,
    toRows,
    toNumber,
    truncateLabel
} from "./chartUtils";

export { toRows };

/* Back-compat lookup: every status resolves through the shared fixed mapping. */
export const STATUS_COLORS = Object.freeze({
    Pending: getStatusColor("Pending"),
    Approved: getStatusColor("Approved"),
    Rejected: getStatusColor("Rejected"),
    Cancelled: getStatusColor("Cancelled"),
    Scheduled: getStatusColor("Scheduled"),
    Available: getStatusColor("Available"),
    Reserved: getStatusColor("Reserved"),
    Assigned: getStatusColor("Assigned"),
    Occupied: getStatusColor("Occupied"),
    Blocked: getStatusColor("Blocked"),
    Draft: getStatusColor("Draft"),
    Published: getStatusColor("Published"),
    Active: getStatusColor("Active"),
    "In Progress": getStatusColor("In Progress"),
    Open: getStatusColor("Open"),
    Closed: getStatusColor("Closed"),
    Registered: getStatusColor("Registered"),
    Confirmed: getStatusColor("Confirmed"),
    Completed: getStatusColor("Completed")
});

const summarizeChart = (title, data) => {
    const total = (data || []).reduce((sum, item) => sum + toNumber(item?.value), 0);
    const parts = (data || [])
        .slice(0, 6)
        .map((item) => `${item.fullName || item.name}: ${item.value}`)
        .join(", ");
    return `${title}. Total ${total}${parts ? `. ${parts}` : ""}.`;
};

const formatCount = (value) => toNumber(value).toLocaleString();

/* -------------------------------------------------------------------------- */
/* Shared states                                                              */
/* -------------------------------------------------------------------------- */

const ChartFrame = ({ height, children, ...rest }) => (
    <div className="flex w-full min-w-0 flex-col" style={{ height }} {...rest}>
        {children}
    </div>
);

const EmptyChart = ({ label = "No data yet" }) => (
    <div
        className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-sm"
        role="status"
        aria-live="polite"
    >
        <span
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ background: CHART_STYLE.emptyBg, color: CHART_STYLE.emptyIcon }}
            aria-hidden="true"
        >
            <Inbox className="h-5 w-5" />
        </span>
        <span style={{ color: CHART_STYLE.emptyText }}>{label}</span>
    </div>
);

const ChartLoading = ({ label = "Loading chart..." }) => (
    <div
        className="flex h-full flex-col justify-center gap-3"
        role="status"
        aria-live="polite"
        aria-label={label}
    >
        <div className="flex flex-1 items-center justify-center">
            <div
                className="h-36 w-36 animate-pulse rounded-full border-[18px]"
                style={{ background: CHART_STYLE.loadingBg, borderColor: CHART_STYLE.loadingBlock }}
            />
        </div>
        <div className="flex justify-center gap-3">
            {[0, 1, 2].map((item) => (
                <span
                    key={item}
                    className="h-3 w-16 animate-pulse rounded-full"
                    style={{ background: CHART_STYLE.loadingBlock }}
                />
            ))}
        </div>
    </div>
);

const ChartError = ({ height, message = "Chart could not be loaded" }) => (
    <div
        className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-sm"
        style={{ height, color: CHART_STYLE.errorText }}
        role="status"
        aria-live="polite"
    >
        <span
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ background: CHART_STYLE.errorBg, color: CHART_STYLE.errorIcon }}
            aria-hidden="true"
        >
            <AlertCircle className="h-5 w-5" />
        </span>
        <span>{message}</span>
    </div>
);

class ChartBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        console.error("Chart render failed:", error, info);
    }

    render() {
        if (this.state.hasError) return <ChartError height={this.props.height} />;
        return this.props.children;
    }
}

/* -------------------------------------------------------------------------- */
/* Shared legend + tooltip                                                    */
/* -------------------------------------------------------------------------- */

const ChartLegend = ({ items }) => (
    <div className="chart-legend mt-1" aria-label="Chart legend">
        {items.map((item, index) => (
            <div key={`${item.name}-${index}`} className="chart-legend-item">
                <span
                    className="chart-legend-swatch rounded-full"
                    style={{ background: item.color }}
                    aria-hidden="true"
                />
                <span className="chart-legend-label" style={{ color: CHART_STYLE.legendText }}>
                    {item.name}
                </span>
                <span className="chart-legend-value" style={{ color: CHART_STYLE.legendValue }}>
                    {formatCount(item.value)}
                </span>
            </div>
        ))}
    </div>
);

const TooltipShell = ({ title, color, label, value }) => (
    <div style={{ ...chartTooltipContentStyle }}>
        <p style={{ ...chartTooltipLabelStyle }}>{title}</p>
        <p
            className="flex items-center gap-1.5"
            style={{ ...chartTooltipItemStyle }}
        >
            <span
                className="inline-block h-2 w-2 flex-none rounded-full"
                style={{ background: color }}
                aria-hidden="true"
            />
            <span>{label}</span>
            <strong style={{ color: CHART_STYLE.tooltip.titleColor }}>{value}</strong>
        </p>
    </div>
);

const DonutTooltip = ({ active, payload, total, seriesLabel }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload || {};
    const value = toNumber(row.value);
    const share = total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
    const color = getSeriesColor(row.name);
    return (
        <TooltipShell
            title={row.fullName || row.name}
            color={color}
            label={seriesLabel ? `${seriesLabel}:` : "Count:"}
            value={`${formatCount(value)} (${share}%)`}
        />
    );
};

const BarTooltip = ({ active, payload, seriesLabel }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload || {};
    return (
        <TooltipShell
            title={row.fullName || row.name}
            color={CHART_SERIES_COLOR}
            label={`${seriesLabel || "Value"}:`}
            value={formatCount(row.value)}
        />
    );
};

/* -------------------------------------------------------------------------- */
/* Donut                                                                      */
/* -------------------------------------------------------------------------- */

const donutCenterKey = "center";

export const DonutPanel = ({
    data,
    height = CHART_STYLE.height,
    totalLabel = "Total",
    seriesLabel = "Count",
    loading = false,
    error = null,
    emptyLabel = "No data yet"
}) => {
    const reducedMotion = chartAnimation.isDisabled();
    const rows = toRows(data);
    const positiveRows = rows.filter((item) => toNumber(item.value) > 0);
    const hasData = positiveRows.length > 0;
    const rowsWithColor = positiveRows.map((item) => ({
        ...item,
        value: toNumber(item.value),
        color: getSeriesColor(item.name)
    }));
    const total = rowsWithColor.reduce((sum, item) => sum + item.value, 0);
    const ariaLabel = summarizeChart(`${totalLabel} distribution chart`, rowsWithColor);

    if (loading) {
        return (
            <ChartFrame height={height}>
                <ChartLoading />
            </ChartFrame>
        );
    }
    if (error) {
        return (
            <ChartFrame height={height}>
                <ChartError />
            </ChartFrame>
        );
    }

    return (
        <ChartBoundary height={height}>
            {!hasData ? (
                <ChartFrame height={height}>
                    <EmptyChart label={emptyLabel} />
                </ChartFrame>
            ) : (
                <ChartFrame height={height} role="img" aria-label={ariaLabel}>
                    <div className="relative min-h-0 min-w-0 flex-1">
                        <div
                            key={donutCenterKey}
                            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
                        >
                            <span
                                className="text-[11px] uppercase tracking-[0.08em]"
                                style={{ color: CHART_STYLE.centerLabel }}
                            >
                                {totalLabel}
                            </span>
                            <span
                                className="text-2xl font-extrabold leading-none"
                                style={{ color: CHART_STYLE.centerValue }}
                            >
                                {formatCount(total)}
                            </span>
                        </div>
                        <div className="h-full w-full min-w-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={rowsWithColor}
                                        dataKey="value"
                                        nameKey="name"
                                        innerRadius="62%"
                                        outerRadius="84%"
                                        /* A single slice is a complete ring: no padding gap
                                           and no white separator stroke. */
                                        paddingAngle={rowsWithColor.length > 1 ? 3 : 0}
                                        stroke={rowsWithColor.length > 1 ? CHART_STYLE.surface : "none"}
                                        strokeWidth={rowsWithColor.length > 1 ? 2 : 0}
                                        isAnimationActive={!reducedMotion}
                                        animationDuration={chartAnimation.duration}
                                        animationEasing={chartAnimation.easing}
                                    >
                                        {rowsWithColor.map((item, index) => (
                                            <Cell
                                                key={`${item.name}-${index}`}
                                                fill={item.color}
                                            />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        content={
                                            <DonutTooltip
                                                total={total}
                                                seriesLabel={seriesLabel}
                                            />
                                        }
                                        wrapperStyle={{ outline: "none" }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                    <ChartLegend
                        items={rowsWithColor.map((item) => ({
                            name: item.fullName || item.name,
                            value: item.value,
                            color: item.color
                        }))}
                    />
                </ChartFrame>
            )}
        </ChartBoundary>
    );
};

export const PiePanel = DonutPanel;

/* -------------------------------------------------------------------------- */
/* Bars                                                                       */
/* -------------------------------------------------------------------------- */

const useMeasuredWidth = () => {
    const ref = useRef(null);
    const [width, setWidth] = useState(0);

    useEffect(() => {
        const node = ref.current;
        if (!node) return undefined;

        const update = () => setWidth(node.clientWidth || 0);
        update();

        if (typeof ResizeObserver === "undefined") {
            window.addEventListener("resize", update);
            return () => window.removeEventListener("resize", update);
        }
        const observer = new ResizeObserver((entries) => {
            const next = entries[0]?.contentRect?.width;
            if (typeof next === "number") setWidth(next);
        });
        observer.observe(node);
        return () => observer.disconnect();
    }, []);

    return [ref, width];
};

export const BarPanel = ({
    data,
    title,
    seriesLabel,
    height = CHART_STYLE.height,
    loading = false,
    error = null,
    emptyLabel = "No data yet"
}) => {
    const reducedMotion = chartAnimation.isDisabled();
    const [chartRef, measuredWidth] = useMeasuredWidth();
    const rows = toRows(data);
    const hasPositiveValue = rows.some((item) => toNumber(item.value) > 0);
    const safeData = rows;
    const label = seriesLabel || title || "Value";
    const barFill = CHART_SERIES_COLOR;
    const gradientId = `bar-${String(title || "chart")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")}`;
    const ariaLabel = summarizeChart(`${title || "Bar"} chart`, safeData);

    const total = rows.reduce((sum, item) => sum + toNumber(item.value), 0);
    const maxValue = rows.reduce(
        (max, item) => Math.max(max, toNumber(item.value)),
        0
    );
    const { ticks, max: axisMax } = buildIntegerTicks(maxValue);

    /* Reserve room for the Y axis (~44px) before fitting X-axis labels. */
    const plotWidth = Math.max(120, (measuredWidth || 320) - 48);
    const { visibleIndices, maxChars } = getBarTickLayout(plotWidth, rows.length);
    const visibleSet = new Set(visibleIndices);

    if (loading) {
        return (
            <ChartFrame height={height}>
                <ChartLoading />
            </ChartFrame>
        );
    }
    if (error) {
        return (
            <ChartFrame height={height}>
                <ChartError />
            </ChartFrame>
        );
    }

    return (
        <ChartBoundary height={height}>
            {!hasPositiveValue ? (
                <ChartFrame height={height}>
                    <EmptyChart label={emptyLabel} />
                </ChartFrame>
            ) : (
                <ChartFrame height={height} role="img" aria-label={ariaLabel}>
                    <div ref={chartRef} className="min-h-0 min-w-0 flex-1">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={safeData}
                                margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
                                barCategoryGap="24%"
                            >
                                <defs>
                                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                        <stop
                                            offset="0%"
                                            stopColor={barFill}
                                            stopOpacity={CHART_STYLE.barGradientFromOpacity}
                                        />
                                        <stop
                                            offset="100%"
                                            stopColor={barFill}
                                            stopOpacity={CHART_STYLE.barGradientToOpacity}
                                        />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid
                                    strokeDasharray="4 4"
                                    stroke={CHART_STYLE.grid}
                                    vertical={false}
                                />
                                <XAxis
                                    dataKey="name"
                                    tick={{
                                        fill: CHART_STYLE.axis,
                                        fontSize: CHART_STYLE.axisFontSize
                                    }}
                                    axisLine={false}
                                    tickLine={false}
                                    interval={(index) =>
                                        rows.length <= visibleIndices.length
                                            ? true
                                            : visibleSet.has(index)
                                    }
                                    tickFormatter={(value, index) =>
                                        truncateLabel(
                                            safeData[index]?.name ?? value,
                                            maxChars
                                        )
                                    }
                                />
                                <YAxis
                                    tick={{
                                        fill: CHART_STYLE.axis,
                                        fontSize: CHART_STYLE.axisFontSize
                                    }}
                                    axisLine={false}
                                    tickLine={false}
                                    width={44}
                                    allowDecimals={false}
                                    domain={[0, axisMax]}
                                    ticks={ticks}
                                    tickFormatter={(value) => formatCount(value)}
                                />
                                <Tooltip
                                    cursor={{ fill: CHART_STYLE.hoverBand }}
                                    content={<BarTooltip seriesLabel={label} />}
                                    wrapperStyle={{ outline: "none" }}
                                />
                                <Bar
                                    dataKey="value"
                                    name={label}
                                    fill={`url(#${gradientId})`}
                                    radius={[10, 10, 0, 0]}
                                    maxBarSize={44}
                                    isAnimationActive={!reducedMotion}
                                    animationDuration={chartAnimation.duration}
                                    animationEasing={chartAnimation.easing}
                                    activeBar={{ style: { filter: "brightness(1.08)" } }}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <ChartLegend
                        items={[{ name: label, value: total, color: barFill }]}
                    />
                </ChartFrame>
            )}
        </ChartBoundary>
    );
};

/* -------------------------------------------------------------------------- */
/* Line / trend (kept on the same shared theme + states)                      */
/* -------------------------------------------------------------------------- */

export const LinePanel = ({
    data,
    title = "Value",
    height = CHART_STYLE.height,
    loading = false,
    error = null,
    emptyLabel = "No data yet"
}) => {
    const reducedMotion = chartAnimation.isDisabled();
    const [chartRef, measuredWidth] = useMeasuredWidth();
    const rows = toRows(data);
    const hasPositiveValue = rows.some((item) => toNumber(item.value) > 0);
    const ariaLabel = summarizeChart(`${title} trend chart`, rows);
    const stroke = CHART_STYLE.lineStroke;
    const maxValue = rows.reduce(
        (max, item) => Math.max(max, toNumber(item.value)),
        0
    );
    const { ticks, max: axisMax } = buildIntegerTicks(maxValue);
    const plotWidth = Math.max(120, (measuredWidth || 320) - 48);
    const { visibleIndices, maxChars } = getBarTickLayout(plotWidth, rows.length);
    const visibleSet = new Set(visibleIndices);

    if (loading) {
        return (
            <ChartFrame height={height}>
                <ChartLoading />
            </ChartFrame>
        );
    }
    if (error) {
        return (
            <ChartFrame height={height}>
                <ChartError />
            </ChartFrame>
        );
    }

    return (
        <ChartBoundary height={height}>
            {!hasPositiveValue ? (
                <ChartFrame height={height}>
                    <EmptyChart label={emptyLabel} />
                </ChartFrame>
            ) : (
                <ChartFrame height={height} role="img" aria-label={ariaLabel}>
                    <div ref={chartRef} className="min-h-0 min-w-0 flex-1">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart
                                data={rows}
                                margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
                            >
                                <defs>
                                    <linearGradient
                                        id="line-area-fill"
                                        x1="0"
                                        y1="0"
                                        x2="0"
                                        y2="1"
                                    >
                                        <stop
                                            offset="0%"
                                            stopColor={stroke}
                                            stopOpacity={0.24}
                                        />
                                        <stop
                                            offset="100%"
                                            stopColor={stroke}
                                            stopOpacity={0}
                                        />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid
                                    strokeDasharray="4 4"
                                    stroke={CHART_STYLE.grid}
                                    vertical={false}
                                />
                                <XAxis
                                    dataKey="name"
                                    tick={{
                                        fill: CHART_STYLE.axis,
                                        fontSize: CHART_STYLE.axisFontSize
                                    }}
                                    axisLine={false}
                                    tickLine={false}
                                    interval={(index) =>
                                        rows.length <= visibleIndices.length
                                            ? true
                                            : visibleSet.has(index)
                                    }
                                    tickFormatter={(value, index) =>
                                        truncateLabel(
                                            rows[index]?.name ?? value,
                                            maxChars
                                        )
                                    }
                                />
                                <YAxis
                                    tick={{
                                        fill: CHART_STYLE.axis,
                                        fontSize: CHART_STYLE.axisFontSize
                                    }}
                                    axisLine={false}
                                    tickLine={false}
                                    width={44}
                                    allowDecimals={false}
                                    domain={[0, axisMax]}
                                    ticks={ticks}
                                    tickFormatter={(value) => formatCount(value)}
                                />
                                <Tooltip
                                    content={<BarTooltip seriesLabel={title} />}
                                    wrapperStyle={{ outline: "none" }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="value"
                                    name={title}
                                    stroke={stroke}
                                    strokeWidth={2.5}
                                    fill="url(#line-area-fill)"
                                    dot={false}
                                    activeDot={{
                                        r: 4,
                                        fill: CHART_STYLE.surface,
                                        stroke,
                                        strokeWidth: 2
                                    }}
                                    isAnimationActive={!reducedMotion}
                                    animationDuration={chartAnimation.duration}
                                    animationEasing={chartAnimation.easing}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                    <ChartLegend
                        items={[
                            {
                                name: title,
                                value: rows.reduce(
                                    (sum, item) => sum + toNumber(item.value),
                                    0
                                ),
                                color: stroke
                            }
                        ]}
                    />
                </ChartFrame>
            )}
        </ChartBoundary>
    );
};

export const TrendPanel = LinePanel;
