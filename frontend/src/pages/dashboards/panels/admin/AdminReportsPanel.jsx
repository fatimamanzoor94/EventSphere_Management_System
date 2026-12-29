import { useMemo, useState } from "react";
import { Printer, RefreshCw, RotateCcw, ShieldCheck } from "lucide-react";

import { http } from "../../../../api/client";
import { useAsync } from "../../../../hooks/useAsync";
import { useToast } from "../../../../context/ToastContext";
import Loading from "../../../../components/Loading";
import Button from "../../../../components/Button";
import { ChartCard, ErrorState } from "../../../../components/Ui";
import { exportViaEndpoint } from "../../../../utils/exportDownload";
import { formatCurrency, formatDateTime } from "../../../../utils/format";
import { BarPanel, DonutPanel } from "../charts";
import { PanelIntro } from "../shared";
import { ExportMenu } from "./AdminUi";

const fmtDateInput = (value) => (value ? String(value).slice(0, 10) : "");

export const AdminReportsPanel = () => {
    const toast = useToast();
    const [draft, setDraft] = useState({ expoId: "", from: "", to: "" });
    const [filters, setFilters] = useState({ expoId: "", from: "", to: "" });
    const [exporting, setExporting] = useState(false);

    const exposData = useAsync(() => http.get("/admin/expos?limit=100"), []);
    const expos = exposData.data?.expos || [];

    const query = useMemo(() => {
        const p = new URLSearchParams();
        if (filters.expoId) p.set("expoId", filters.expoId);
        if (filters.from) p.set("from", filters.from);
        if (filters.to) p.set("to", filters.to);
        const s = p.toString();
        return s ? `/admin/report?${s}` : "/admin/report";
    }, [filters]);

    const { data, loading, error, run } = useAsync(() => http.get(query), [query]);

    if (loading && !data) return <Loading label="Generating report from live data..." />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;
    if (!data?.report) return <Loading label="Generating report from live data..." />;

    const report = data.report;
    const totals = report.totals || {
        totalUsers: Object.values(report.usersByRole || {}).reduce((a, b) => a + b, 0),
        totalExpos: Object.values(report.exposByStatus || {}).reduce((a, b) => a + b, 0),
        totalApplications: Object.values(report.applicationsByStatus || {}).reduce((a, b) => a + b, 0),
        totalReservations: Object.values(report.reservationsByStatus || {}).reduce((a, b) => a + b, 0),
        boothRevenue: report.boothRevenue || 0
    };

    const selectedExpo = expos.find((e) => String(e._id) === String(filters.expoId));
    const filterSummary = [
        selectedExpo ? `Expo: ${selectedExpo.title}` : "Expo: All expos",
        filters.from ? `From: ${filters.from}` : null,
        filters.to ? `To: ${filters.to}` : null
    ].filter(Boolean).join(" | ");

    const handleExport = async (format) => {
        if (exporting) return;
        setExporting(true);
        try {
            const params = {};
            if (filters.expoId) params.expoId = filters.expoId;
            if (filters.from) params.from = filters.from;
            if (filters.to) params.to = filters.to;
            await exportViaEndpoint({
                url: "/admin/report/export",
                params,
                format,
                fallbackName: "admin-report"
            });
            toast.success(
                format === "csv"
                    ? "Report exported as CSV."
                    : "Report exported as Excel (.xlsx)."
            );
        } catch (err) {
            toast.error(err.message || "Could not export the report.");
        } finally {
            setExporting(false);
        }
    };

    const apply = () => setFilters({ ...draft });
    const clear = () => { const empty = { expoId: "", from: "", to: "" }; setDraft(empty); setFilters(empty); };

    return (
        <>
            <style>{`@media print { body * { visibility: hidden !important; } .admin-report-print, .admin-report-print * { visibility: visible !important; } .admin-report-print { position: absolute; left: 0; top: 0; width: 100%; } .no-print { display: none !important; } }`}</style>
            <PanelIntro
                title="Reports"
                description="Live platform totals generated from live data."
                action={
                    <div className="no-print flex flex-wrap items-center gap-2">
                        <ExportMenu
                            onExport={handleExport}
                            exporting={exporting}
                            disabled={loading}
                            label="Export"
                        />
                        <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>
                            Print / Save PDF
                        </Button>
                    </div>
                }
            />
            <div className="admin-report-print space-y-5">
                <div className="card p-5">
                    <div className="no-print grid gap-3 md:grid-cols-2 xl:grid-cols-6">
                        <label className="block md:col-span-2">
                            <span className="mb-1 block text-xs font-medium text-muted">Expo</span>
                            <select className="input" value={draft.expoId} onChange={(e) => setDraft((d) => ({ ...d, expoId: e.target.value }))}>
                                <option value="">All expos</option>
                                {expos.map((expo) => <option key={expo._id} value={expo._id}>{expo.title}</option>)}
                            </select>
                        </label>
                        <label className="block">
                            <span className="mb-1 block text-xs font-medium text-muted">From</span>
                            <input className="input" type="date" value={fmtDateInput(draft.from)} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} />
                        </label>
                        <label className="block">
                            <span className="mb-1 block text-xs font-medium text-muted">To</span>
                            <input className="input" type="date" value={fmtDateInput(draft.to)} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} />
                        </label>
                        <div className="flex flex-wrap items-end gap-2 md:col-span-2">
                            <Button variant="primary" size="sm" type="button" onClick={apply}>Apply</Button>
                            <Button variant="secondary" size="sm" type="button" icon={RotateCcw} onClick={clear}>Clear</Button>
                            <Button variant="secondary" size="sm" type="button" icon={RefreshCw} onClick={run}>Refresh</Button>
                        </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                        <div>
                            <h3 className="font-bold text-heading">Platform report</h3>
                            <p className="mt-1 text-xs text-slate-500">Generated {formatDateTime(report.generatedAt)}.</p>
                            <p className="mt-1 text-xs text-muted">{filterSummary}</p>
                            {report.filters?.usersScope === "global" && filters.expoId && (
                                <p className="mt-1 text-xs text-muted">User totals are platform-wide (users are not expo-owned).</p>
                            )}
                        </div>
                    </div>

                    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                        <div className="rounded-xl bg-app p-4"><p className="text-xs text-slate-500">Users</p><p className="text-xl font-bold text-heading">{totals.totalUsers}</p></div>
                        <div className="rounded-xl bg-app p-4"><p className="text-xs text-slate-500">Expos</p><p className="text-xl font-bold text-heading">{totals.totalExpos}</p></div>
                        <div className="rounded-xl bg-app p-4"><p className="text-xs text-slate-500">Applications</p><p className="text-xl font-bold text-heading">{totals.totalApplications}</p></div>
                        <div className="rounded-xl bg-app p-4"><p className="text-xs text-slate-500">Reservations</p><p className="text-xl font-bold text-heading">{totals.totalReservations}</p></div>
                        <div className="rounded-xl bg-violet-soft p-4"><p className="text-xs text-violet-600">Approved booth revenue</p><p className="text-xl font-bold text-violet-600">{formatCurrency(totals.boothRevenue)}</p></div>
                    </div>
                </div>

                <div className="chart-grid">
                    <ChartCard title="Expos by status">
                        <DonutPanel data={report.exposByStatus} totalLabel="Expos" />
                    </ChartCard>
                    <ChartCard title="Monthly registrations">
                        <BarPanel data={report.registrationsByMonth || []} title="Registrations" />
                    </ChartCard>
                    <ChartCard title="Application statuses">
                        <DonutPanel data={report.applicationsByStatus} totalLabel="Applications" />
                    </ChartCard>
                    <ChartCard title="Reservation statuses">
                        <DonutPanel data={report.reservationsByStatus} totalLabel="Reservations" />
                    </ChartCard>
                </div>

                <div className="card p-5">
                    <h3 className="font-bold text-heading">Users by role</h3>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {Object.entries(report.usersByRole || {}).map(([role, count]) => (
                            <div key={role} className="rounded-xl bg-app p-4">
                                <p className="text-xs text-slate-500">{role}s</p>
                                <p className="text-xl font-bold text-heading">{count}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <p className="flex items-center gap-2 text-xs text-muted">
                    <ShieldCheck className="h-4 w-4" /> All figures are derived from live data.
                </p>
            </div>
        </>
    );
};

export default AdminReportsPanel;
