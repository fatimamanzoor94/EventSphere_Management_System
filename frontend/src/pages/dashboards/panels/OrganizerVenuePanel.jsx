import Button from "../../../components/Button";
import { Field, Modal } from "../../../components/Ui";
import { PanelIntro } from "./shared";
import VenueTabs from "./venue/VenueTabs";
import VenueKpis from "./venue/VenueKpis";
import HallsTab from "./venue/HallsTab";
import BoothsTab from "./venue/BoothsTab";
import HallModal from "./venue/HallModal";
import BoothModal from "./venue/BoothModal";
import ConfirmDialog from "./venue/ConfirmDialog";
import VenueHeader from "./venue/VenueHeader";
import { BOOTH_FILTER_STATUSES, HALL_STATUSES } from "./venue/venueModel";
import { boothTone, isBlockedStatus } from "./venue/venueUtils";
import { useOrganizerVenue } from "./venue/useOrganizerVenue";

const OrganizerVenuePanel = () => {
    const {
        expos, expoId, changeExpo, exposQuery, openBoothCreate, openHallCreate, addBoothDisabled, addHallDisabled,
        exportCsv, exporting, handleRefresh, refreshing, view, updateView, overview, overviewQuery, totalHalls, activeHalls,
        inactiveHalls, plannedCapacity, showExpo, kpiLoading, countsLoading, hallFilters, updateHallFilter, halls, hallPagination, hallsQuery, saving,
        openHallEdit, requestDeleteHall, viewBoothsOfHall, boothFilters, updateBoothFilter, hallOptions, booths,
        selectedBoothIds, boothViewMode, setBoothViewMode, boothPagination, boothsQuery, clearSelection, requestBulkAction,
        setBoothStatus, bulkBusy, toggleSort, toggleSelectAll, toggleSelected, openBoothEdit, requestDeleteBooth,
        requestToggleBlock, asText, formatAreaPreview, formatPricePreview, hallModal, boothModal, errors, requestClose,
        saveHall, saveBooth, fieldProps, setHallField, setBoothField, setBoothModal, bulkItems, toggleFacility, removeFacility,
        confirmDialog, confirming, setConfirmDialog, confirmAction, discardTarget, setDiscardTarget, confirmDiscard
    } = useOrganizerVenue();

    return (
        <>
            <VenueHeader
                expos={expos}
                expoId={expoId}
                onExpoChange={changeExpo}
                exposLoading={exposQuery.loading}
                exposError={exposQuery.error}
                onAddBooth={() => openBoothCreate()}
                onAddHall={openHallCreate}
                canAddBooth={!addBoothDisabled}
                canAddHall={!addHallDisabled}
                onExport={exportCsv}
                exporting={exporting}
                onRefresh={handleRefresh}
                refreshing={refreshing}
            />

            <VenueKpis
                totalHalls={totalHalls}
                activeHalls={activeHalls}
                inactiveHalls={inactiveHalls}
                totalBooths={overview.total}
                plannedCapacity={plannedCapacity}
                available={overview.available}
                booked={overview.booked}
                blocked={overview.blocked}
                bookedRevenue={overview.bookedRevenue}
                totalValue={overview.totalValue}
                loading={kpiLoading}
            />

            <div className="mt-6">
                <VenueTabs
                    active={view}
                    onChange={updateView}
                    expoId={expoId}
                />
            </div>

            <div
                id={`venue-panel-${view}`}
                role="tabpanel"
                aria-labelledby={`venue-tab-${view}`}
                className="mt-4"
            >
                {view === "booths" ? (
                    <BoothsTab
                        booths={booths}
                        loading={boothsQuery.loading}
                        error={boothsQuery.error}
                        onRetry={() => boothsQuery.run().catch(() => {})}
                        filters={boothFilters}
                        onFilterChange={updateBoothFilter}
                        onSort={(field) => toggleSort("booth", field)}
                        onLimit={(limit) => updateBoothFilter({ limit })}
                        onPage={(page) => updateBoothFilter({ page })}
                        pagination={boothPagination}
                        hallOptions={hallOptions}
                        showExpo={showExpo}
                        counts={{
                            total: overview.total,
                            available: overview.available,
                            booked: overview.booked,
                            blocked: overview.blocked
                        }}
                        countsLoading={countsLoading}
                        canAddBooth={!addBoothDisabled}
                        onEdit={openBoothEdit}
                        onBlock={requestToggleBlock}
                        onDuplicate={(booth) => openBoothCreate(booth)}
                        onDelete={requestDeleteBooth}
                        selectedIds={selectedBoothIds}
                        onToggleSelected={toggleSelected}
                        onToggleSelectAll={toggleSelectAll}
                        onClearSelection={clearSelection}
                        onBulkAction={requestBulkAction}
                        bulkBusy={bulkBusy}
                        viewMode={boothViewMode}
                        onViewModeChange={setBoothViewMode}
                    />
                ) : (
                    <HallsTab
                        halls={halls}
                        loading={hallsQuery.loading}
                        error={hallsQuery.error}
                        onRetry={() => hallsQuery.run().catch(() => {})}
                        filters={hallFilters}
                        onFilterChange={updateHallFilter}
                        onLimit={(limit) => updateHallFilter({ limit })}
                        onPage={(page) => updateHallFilter({ page })}
                        pagination={hallPagination}
                        hallStats={overview.byHall}
                        overviewLoading={overviewQuery.loading}
                        canAddHall={!addHallDisabled}
                        onViewBooths={viewBoothsOfHall}
                        onEdit={openHallEdit}
                        onDelete={requestDeleteHall}
                    />
                )}
            </div>

            <HallModal expos={expos} hallModal={hallModal} errors={errors} saving={saving} requestClose={requestClose} saveHall={saveHall} fieldProps={fieldProps} setHallField={setHallField} asText={asText} />

            <BoothModal boothModal={boothModal} errors={errors} saving={saving} requestClose={requestClose} saveBooth={saveBooth} fieldProps={fieldProps} setBoothField={setBoothField} setBoothModal={setBoothModal} hallOptions={hallOptions} asText={asText} formatPricePreview={formatPricePreview} formatAreaPreview={formatAreaPreview} bulkItems={bulkItems} toggleFacility={toggleFacility} removeFacility={removeFacility} />

            <ConfirmDialog
                open={Boolean(confirmDialog)}
                title={confirmDialog?.title || ""}
                message={confirmDialog?.message || ""}
                confirmLabel={confirmDialog?.confirmLabel || "Confirm"}
                danger={confirmDialog?.danger}
                disabled={Boolean(confirmDialog?.disabled)}
                busy={confirming}
                onClose={() => !confirming && setConfirmDialog(null)}
                onConfirm={confirmAction}
            />

            <ConfirmDialog
                open={Boolean(discardTarget)}
                title="Discard changes?"
                message="Your unsaved changes will be lost. Continue?"
                confirmLabel="Discard changes"
                danger
                onClose={() => setDiscardTarget(null)}
                onConfirm={confirmDiscard}
            />
        </>
    );
};

export default OrganizerVenuePanel;
