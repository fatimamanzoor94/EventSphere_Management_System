import { useMemo, useState } from "react";
import { Info, Maximize2, Minus, Plus } from "lucide-react";
import Button from "./Button";
import { BOOTH_STATUS_META } from "./Ui";

/* Floor-plan fills reuse the design tokens so SVGs match the rest of the app. */
const bookedColor = { fill: "#F5EAF4", stroke: "#8064A8", text: "#15132D" };
const colors = {
    Available: { fill: "#E7F6ED", stroke: "#16A34A", text: "#15132D" },
    Reserved: bookedColor,
    Booked: bookedColor,
    Assigned: bookedColor,
    Occupied: bookedColor,
    Blocked: { fill: "#FDEAEA", stroke: "#DC2626", text: "#15132D" },
    Unavailable: { fill: "#FDEAEA", stroke: "#DC2626", text: "#15132D" }
};

/* Organizer palette: three clearly distinct purple/blue/pink status groups. */
const organizerColors = {
    Available: { fill: "#E6F0FF", stroke: "#2563EB", text: "#15132D" },
    Reserved: { fill: "#F0E7FC", stroke: "#7C3AED", text: "#15132D" },
    Booked: { fill: "#F0E7FC", stroke: "#7C3AED", text: "#15132D" },
    Assigned: { fill: "#F0E7FC", stroke: "#7C3AED", text: "#15132D" },
    Occupied: { fill: "#F0E7FC", stroke: "#7C3AED", text: "#15132D" },
    Blocked: { fill: "#FCE7F3", stroke: "#DB2777", text: "#15132D" },
    Unavailable: { fill: "#FCE7F3", stroke: "#DB2777", text: "#15132D" }
};

const organizerLegend = [
    { label: "Available", color: organizerColors.Available },
    { label: "Booked", color: organizerColors.Booked },
    { label: "Blocked", color: organizerColors.Blocked }
];

const ZONE_PALETTE = ["#7C3AED", "#2563EB", "#DB2777", "#9333EA", "#0284C7"];

const intersects = (a, b, padding = 0) =>
    a.x < b.x + b.width + padding &&
    a.x + a.width + padding > b.x &&
    a.y < b.y + b.height + padding &&
    a.y + a.height + padding > b.y;

/* Hall geometry shared by the renderer and the zone layout so both always agree
   on where the hall outline and its title sit. */
const getHallRect = (hall, width, height) => {
    const layout = hall?.layout || {};
    return {
        x: Number(layout.x) || 40,
        y: Number(layout.y) || 50,
        width: Number(layout.width) || Math.min(width - 80, 620),
        height: Number(layout.height) || Math.min(height - 100, 360)
    };
};

const getHallLabel = (hall) =>
    `${hall?.hallName ?? ""} (${hall?.hallCode ?? ""})`;

const getHallTitleRect = (hall, hallRect) => {
    const labelLength = getHallLabel(hall).length;
    const textWidth = Math.min(
        Math.max(80, hallRect.width - 20),
        Math.max(140, labelLength * 7.4)
    );
    return {
        x: hallRect.x + 8,
        y: hallRect.y + 8,
        width: textWidth + 12,
        height: 24
    };
};

const isInsideRect = (rect, container) =>
    rect.x >= container.x &&
    rect.y >= container.y &&
    rect.x + rect.width <= container.x + container.width &&
    rect.y + rect.height <= container.y + container.height;

/* A zone collides with the hall outline only when it touches/crosses the
   border band. Zones fully inside the hall interior remain valid placements. */
const touchesHallOutline = (rect, hallRect, gap = 6) => {
    const outer = {
        x: hallRect.x - gap,
        y: hallRect.y - gap,
        width: hallRect.width + gap * 2,
        height: hallRect.height + gap * 2
    };
    if (!intersects(rect, outer)) return false;
    const inner = {
        x: hallRect.x + gap,
        y: hallRect.y + gap,
        width: hallRect.width - gap * 2,
        height: hallRect.height - gap * 2
    };
    return !(inner.width > 0 && inner.height > 0 && isInsideRect(rect, inner));
};

/* Keeps named zones visible and clear of hall outlines, hall titles, booths
 * and each other. Zones the user has already saved in a clear position keep
 * their exact saved coordinates; only conflicting zones are relocated. */
const layoutZones = (rawZones, width, height, occupiedRects, hallObstacles = []) => {
    const placed = [];
    (rawZones || []).forEach((zone, index) => {
        const zw = Math.max(40, Math.min(width - 16, Number(zone?.width) || 120));
        const zh = Math.max(40, Math.min(height - 16, Number(zone?.height) || 80));
        const candidate = {
            ...zone,
            x: Math.max(0, Math.min(width - zw, Number(zone?.x) || 0)),
            y: Math.max(0, Math.min(height - zh, Number(zone?.y) || 0)),
            width: zw,
            height: zh
        };

        const collides = (rect) =>
            occupiedRects.some((other) => intersects(rect, other, 4)) ||
            placed.some((other) => intersects(rect, other, 4)) ||
            hallObstacles.some(
                ({ outline, title }) =>
                    touchesHallOutline(rect, outline) || intersects(rect, title, 4)
            );

        if (collides(candidate)) {
            let found = null;
            const limitY = Math.max(0, height - zh);
            const limitX = Math.max(0, width - zw);
            const minY = Math.min(8, limitY);
            const minX = Math.min(8, limitX);
            for (let y = minY; y <= limitY && !found; y += 20) {
                for (let x = minX; x <= limitX && !found; x += 20) {
                    const slot = { ...candidate, x, y };
                    if (!collides(slot)) found = slot;
                }
            }
            if (found) {
                candidate.x = found.x;
                candidate.y = found.y;
            }
        }

        /* Pick a palette color different from nearby zones so the legend reads clearly. */
        const nearbyColors = new Set(
            placed
                .filter((other) => intersects(candidate, other, 40))
                .map((other) => other.color)
        );
        let color = ZONE_PALETTE[index % ZONE_PALETTE.length];
        if (nearbyColors.has(color)) {
            color = ZONE_PALETTE.find((c) => !nearbyColors.has(c)) || color;
        }
        placed.push({ ...candidate, color });
    });
    return placed;
};

const FloorPlanCanvas = ({
    floorPlan,
    halls = [],
    booths = [],
    onBoothClick,
    onBoothOpen,
    organizerView = false,
    className = ""
}) => {
    const [zoom, setZoom] = useState(1);
    const [selected, setSelected] = useState(null);

    const width = floorPlan?.dimensions?.width || 900;
    const height = floorPlan?.dimensions?.height || 600;
    const settings = floorPlan?.canvasSettings || {};
    const palette = organizerView ? organizerColors : colors;

    const positionedBooths = useMemo(() => {
        return booths.map((booth, index) => {
            const layout = booth.layout || {};
            const boothWidth = Number(layout.width) || 86;
            const boothHeight = Number(layout.height) || 66;

            const position =
                booth.position && Number.isFinite(Number(booth.position.x))
                    ? booth.position
                    : {
                          x: 70 + (index % 6) * 130,
                          y: 90 + Math.floor(index / 6) * 110
                      };

            return {
                booth,
                x: Number(position.x) || 0,
                y: Number(position.y) || 0,
                width: boothWidth,
                height: boothHeight,
                color: palette[booth.status] || palette.Available
            };
        });
    }, [booths, palette]);

    const hallObstacles = useMemo(
        () =>
            halls.map((hall) => {
                const outline = getHallRect(hall, width, height);
                return { outline, title: getHallTitleRect(hall, outline) };
            }),
        [halls, width, height]
    );

    const occupiedRects = useMemo(() => {
        const rects = positionedBooths.map(({ x, y, width: bw, height: bh }) => ({
            x,
            y,
            width: bw,
            height: bh
        }));
        const entrance = floorPlan?.entrance;
        if (entrance != null) {
            rects.push({
                x: Number(entrance.x ?? width / 2 - 60) || 0,
                y: Number(entrance.y ?? height - 40) || 0,
                width: Number(entrance.width) || 120,
                height: Number(entrance.height) || 34
            });
        }
        return rects;
    }, [positionedBooths, floorPlan?.entrance, width, height]);

    const zoneRects = useMemo(
        () => organizerView
            ? layoutZones(
                  floorPlan?.zones,
                  width,
                  height,
                  occupiedRects,
                  hallObstacles
              )
            : (floorPlan?.zones || []).map((zone, index) => ({
                  ...zone,
                  color: zone.color || "#F5EAF4",
                  key: `zone-${index}`
              })),
        [organizerView, floorPlan?.zones, width, height, occupiedRects, hallObstacles]
    );

    /* Keep the organizer canvas compact enough that its legend stays close to
       the plan instead of requiring a long scroll on desktop. */
    const organizerMaxHeight = 420;
    const organizerMaxWidth = Math.max(
        520,
        Math.round(width * Math.min(1, organizerMaxHeight / Math.max(1, height)))
    );
    const canvasStyle = organizerView
        ? {
              width: "100%",
              minWidth: 520,
              maxWidth: organizerMaxWidth,
              marginLeft: "auto",
              marginRight: "auto",
              transform: `scale(${zoom})`,
              transformOrigin: "top center",
              marginBottom:
                  zoom > 1
                      ? Math.round(Math.min(height, organizerMaxHeight) * (zoom - 1))
                      : 0
          }
        : { width, transform: `scale(${zoom})`, marginBottom: (zoom - 1) * height };

    return (
        <div className={`overflow-hidden rounded-2xl border border-line bg-white ${className}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                <div>
                    <h3 className="text-sm font-bold text-heading">
                        {floorPlan?.title || "Interactive floor plan"}
                    </h3>
                    <p className="text-xs text-slate-500">
                        {floorPlan?.status === "Published" ? "Published" : "Draft"} · {booths.length} booths
                    </p>
                </div>
                <div className="flex items-center gap-1.5">
                    <Button variant="icon-neutral" size="icon" type="button" onClick={() => setZoom((value) => Math.max(0.6, value - 0.15))} aria-label="Zoom out" icon={Minus} />
                    <span className="w-10 text-center text-xs font-semibold text-slate-600">
                        {Math.round(zoom * 100)}%
                    </span>
                    <Button variant="icon-neutral" size="icon" type="button" onClick={() => setZoom((value) => Math.min(1.8, value + 0.15))} aria-label="Zoom in" icon={Plus} />
                    <Button variant="icon-neutral" size="icon" type="button" onClick={() => setZoom(1)} aria-label="Reset zoom" icon={Maximize2} />
                </div>
            </div>

            <div className="thin-scroll overflow-auto bg-app p-4">
                <div
                    className="mx-auto origin-top transition-transform"
                    style={canvasStyle}
                >
                    <svg
                        viewBox={`0 0 ${width} ${height}`}
                        className="w-full rounded-xl border border-line shadow-inner"
                        style={{ backgroundColor: settings.backgroundColor || "#F5EAF4" }}
                        role="img"
                        aria-label="Expo floor plan"
                    >
                        <defs>
                            <pattern
                                id="floor-grid"
                                width={settings.gridSize || 40}
                                height={settings.gridSize || 40}
                                patternUnits="userSpaceOnUse"
                            >
                                <path
                                    d={`M ${settings.gridSize || 40} 0 L 0 0 0 ${settings.gridSize || 40}`}
                                    fill="none"
                                    stroke="#E4DDF0"
                                    strokeWidth="1"
                                />
                            </pattern>
                        </defs>

                        {settings.showGrid !== false && (
                            <rect width={width} height={height} fill="url(#floor-grid)" />
                        )}

                        {floorPlan?.entrance != null && (
                            <g>
                                <rect
                                    x={floorPlan.entrance.x ?? width / 2 - 60}
                                    y={floorPlan.entrance.y ?? height - 40}
                                    width={floorPlan.entrance.width || 120}
                                    height={floorPlan.entrance.height || 34}
                                    rx="8"
                                    fill="#3B3857"
                                />
                                <text
                                    x={(floorPlan.entrance.x ?? width / 2 - 60) + (floorPlan.entrance.width || 120) / 2}
                                    y={(floorPlan.entrance.y ?? height - 40) + 22}
                                    textAnchor="middle"
                                    fill="white"
                                    fontSize="12"
                                    fontWeight="700"
                                >
                                    ENTRANCE
                                </text>
                            </g>
                        )}

                        {zoneRects.map((zone, index) => (
                            <g key={zone.key || `zone-${index}`}>
                                <rect
                                    x={zone.x || 0}
                                    y={zone.y || 0}
                                    width={zone.width || 120}
                                    height={zone.height || 80}
                                    rx="10"
                                    fill={zone.color || "#F5EAF4"}
                                    fillOpacity={organizerView ? "0.22" : "0.6"}
                                    stroke={organizerView ? zone.color : "#E4DDF0"}
                                    strokeDasharray="5 4"
                                />
                                <text
                                    x={(zone.x || 0) + 10}
                                    y={(zone.y || 0) + 20}
                                    fill="#15132D"
                                    fontSize="11"
                                    fontWeight="700"
                                >
                                    {zone.name}
                                </text>
                            </g>
                        ))}

                        {halls.map((hall) => {
                            const hallRect = getHallRect(hall, width, height);

                            return (
                                <rect
                                    key={hall._id}
                                    x={hallRect.x}
                                    y={hallRect.y}
                                    width={hallRect.width}
                                    height={hallRect.height}
                                    rx="14"
                                    fill="none"
                                    stroke="#6B6889"
                                    strokeWidth="2"
                                    strokeDasharray="8 5"
                                />
                            );
                        })}

                        {halls.map((hall) => {
                            const hallRect = getHallRect(hall, width, height);
                            return (
                                <text
                                    key={`hall-label-${hall._id}`}
                                    x={hallRect.x + 14}
                                    y={hallRect.y + 26}
                                    fill="#6B6889"
                                    fontSize="12"
                                    fontWeight="700"
                                >
                                    {getHallLabel(hall)}
                                </text>
                            );
                        })}

                        {positionedBooths.map(({ booth, x, y, width: bw, height: bh, color }) => {
                            const isSelected = selected === booth._id;

                            return (
                                <g
                                    key={booth._id}
                                    className={onBoothClick ? "cursor-pointer" : ""}
                                    onClick={() => {
                                        setSelected(isSelected ? null : booth._id);
                                        onBoothClick?.(booth);
                                        onBoothOpen?.(booth);
                                    }}
                                >
                                    <title>
                                        {`Booth ${booth.boothNumber || ""} — ${
                                            BOOTH_STATUS_META[booth.status]?.label || booth.status || "Available"
                                        }${BOOTH_STATUS_META[booth.status]?.description ? `: ${BOOTH_STATUS_META[booth.status].description}` : ""}`}
                                    </title>
                                    <rect
                                        x={x}
                                        y={y}
                                        width={bw}
                                        height={bh}
                                        rx="8"
                                        fill={color.fill}
                                        stroke={isSelected ? "#8064A8" : color.stroke}
                                        strokeWidth={isSelected ? 3 : 1.5}
                                    />
                                    <text
                                        x={x + bw / 2}
                                        y={y + bh / 2 - 2}
                                        textAnchor="middle"
                                        fill={color.text}
                                        fontSize="12"
                                        fontWeight="800"
                                    >
                                        {booth.boothNumber || "Booth"}
                                    </text>
                                    <text
                                        x={x + bw / 2}
                                        y={y + bh / 2 + 14}
                                        textAnchor="middle"
                                        fill={color.text}
                                        fontSize="9"
                                    >
                                        {BOOTH_STATUS_META[booth.status]?.label || booth.status || "Available"}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
                {(organizerView ? organizerLegend : Object.entries(colors).map(([label, value]) => ({ label, color: value }))).map(({ label, color }) => (
                    <span key={label} className="flex items-center gap-1.5">
                        <span
                            className="h-3 w-3 rounded"
                            style={{ background: color.fill, border: `1.5px solid ${color.stroke}` }}
                        />
                        {label}
                    </span>
                ))}
                {organizerView && zoneRects.length > 0 && (
                    <span className="flex flex-wrap items-center gap-3 border-l border-line pl-4">
                        <span className="font-semibold text-slate-500">Zones</span>
                        {zoneRects.map((zone, index) => (
                            <span key={zone.key || `legend-zone-${index}`} className="flex items-center gap-1.5">
                                <span
                                    className="h-3 w-3 rounded"
                                    style={{ background: `${zone.color}33`, border: `1.5px solid ${zone.color}` }}
                                />
                                {zone.name || `Zone ${index + 1}`}
                            </span>
                        ))}
                    </span>
                )}
                {!floorPlan && (
                    <span className="ml-auto flex items-center gap-1.5 text-muted">
                        <Info className="h-3.5 w-3.5" /> No published map yet
                    </span>
                )}
            </div>
        </div>
    );
};

export default FloorPlanCanvas;
