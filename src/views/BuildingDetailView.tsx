import React, { useMemo, useState } from 'react';
import { BuildingPhoto } from '../components/BuildingPhoto';
import { CampusDiagram3D } from '../components/CampusDiagram3D';
import { StatusBadge } from '../components/StatusBadge';
import { CollapsiblePillMorph } from '../components/TapPillTransitions';
import { TopNav } from '../components/TopNav';
import { useCampus } from '../context/CampusContext';
import { computeCampusRoute } from '../utils/campusRouter';

export function BuildingDetailView() {
  const {
    buildings,
    events,
    selectedBuildingId,
    routeOriginId,
    setRouteOriginId,
    navigate,
    submitVisitorReport,
  } = useCampus();

  const building =
    buildings.find((b) => b.id === selectedBuildingId) || buildings[0];

  const sortedBuildings = useMemo(
    () => [...buildings].sort((a, b) => Number(a.code) - Number(b.code)),
    [buildings]
  );

  const computedRoute = useMemo(
    () => computeCampusRoute(buildings, routeOriginId, building.id),
    [buildings, routeOriginId, building.id]
  );

  const [reportOpen, setReportOpen] = useState(false);
  const [reportNote, setReportNote] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [showDetailCard, setShowDetailCard] = useState(true);
  const [showFrontOffice, setShowFrontOffice] = useState(true);

  const venueEvents = events.filter((evt) => evt.venueId === building.id);

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitVisitorReport(
      building.id,
      reportNote.trim() || 'Opening hours or access note needs verification'
    );
    setReportSent(true);
    setReportOpen(false);
    setReportNote('');
  };

  return (
    <div className="relative w-full min-h-screen flex flex-col justify-between overflow-x-hidden">
      {/* Floating Top Navigation Bar */}
      <TopNav activeNav="buildings" />

      {/* Semi-3D Campus Diagram Backdrop with Active Walking Route */}
      <CampusDiagram3D
        buildings={buildings}
        selectedBuildingId={building.id}
        originBuildingId={routeOriginId}
        computedRoutePoints={computedRoute?.points}
        showRoute
        detailMode
      />

      {/* Floating Left Building Detail Card */}
      <main className="relative z-10 flex-1 px-3 sm:px-page-margin py-3 sm:py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-gutter-lg items-start pointer-events-none">
        {showDetailCard ? (
        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden shadow-lg flex flex-col pointer-events-auto">
          {/* Front Photo with Overlaid Back & Hide Buttons */}
          <div className="relative">
            <BuildingPhoto
              building={building}
              className="w-full h-44 sm:h-56 object-cover"
              iconSizeClass="text-display-md"
            />
            <button
              type="button"
              onClick={() => navigate('map', { buildingId: building.id })}
              className="absolute top-3 left-3 inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant shadow-sm hover:bg-light-surface-container-low cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_back
              </span>
              <span className="font-body text-label-sm">Back to Map</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDetailCard(false)}
              aria-label="Hide building details card"
              title="Hide details"
              className="absolute top-3 right-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface border border-light-outline-variant shadow-sm hover:bg-light-surface-container-low font-body text-label-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                visibility_off
              </span>
              <span>Hide</span>
            </button>
            <span className="absolute bottom-3 left-3 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-sm border border-light-outline-variant">
              BLDG {building.code}
            </span>
          </div>

          <div className="p-4 sm:p-gutter-lg flex flex-col gap-gutter-md">
            {/* Title & Status */}
            <div className="flex items-start justify-between gap-gutter-sm">
              <div>
                <h1 className="font-headline text-headline-md sm:text-headline-lg text-light-on-surface">
                  {building.name}
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Landmark: {building.landmarkDetail}
                </p>
              </div>
              <StatusBadge status={building.status} size="md" />
            </div>

            {/* 3-Column Quick Info Strip (2+1 wrap on narrow phones) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm bg-light-surface-container-low rounded-md p-3 sm:p-gutter-md">
              <div>
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  Opening Hours
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  {building.hoursShort}
                </p>
              </div>
              <div>
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  Last Updated
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  {building.lastUpdated}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  Walk Time
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  {computedRoute && !computedRoute.sameBuilding
                    ? `${computedRoute.walkMinutes} min (${computedRoute.distanceMeters} m)`
                    : building.walkTime}
                </p>
              </div>
            </div>

            {/* Route Starting Point Selector */}
            <div className="bg-light-secondary-container/60 border border-light-outline-variant rounded-md p-gutter-sm flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label
                  htmlFor="detail-origin-select"
                  className="font-body text-label-sm text-light-on-surface flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                    directions_walk
                  </span>
                  <span>Directions From</span>
                </label>
                {computedRoute && !computedRoute.sameBuilding && (
                  <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                    {computedRoute.viaSummary}
                  </span>
                )}
              </div>
              <select
                id="detail-origin-select"
                value={routeOriginId}
                onChange={(e) => setRouteOriginId(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface px-2.5 py-1.5 font-body text-body-md focus:border-light-primary focus:outline-none cursor-pointer"
              >
                {sortedBuildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    #{Number(b.code)} {b.shortName} ({b.legendName})
                  </option>
                ))}
              </select>
            </div>

            {/* Current & Next Event */}
            <div className="border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm text-light-primary">
                Current &amp; Next Event
              </span>
              {venueEvents.length > 0 ? (
                <div className="flex flex-col gap-gutter-xs">
                  {venueEvents.map((evt) => (
                    <p key={evt.id} className="font-body text-body-md text-light-on-surface">
                      <strong>{evt.title}</strong> ({evt.startTime} – {evt.endTime},{' '}
                      {evt.organiser}).
                    </p>
                  ))}
                </div>
              ) : (
                <p className="font-body text-body-md text-light-on-surface">
                  {building.eventDetail}
                </p>
              )}
            </div>

            {/* Rooms Inside */}
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Rooms Inside
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-xs">
                {building.rooms.map((room) => (
                  <div
                    key={room.name}
                    className="bg-light-surface-container-low rounded-sm px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-xs"
                  >
                    <span className="font-body text-body-md text-light-on-surface">
                      {room.name}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0">
                      {room.floor}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Inline Report Form if opened */}
            {reportOpen && !reportSent && (
              <form
                onSubmit={handleReportSubmit}
                className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm"
              >
                <label
                  htmlFor="visitor-report-input"
                  className="font-body text-label-sm text-light-on-surface"
                >
                  What looks outdated or closed?
                </label>
                <input
                  id="visitor-report-input"
                  type="text"
                  value={reportNote}
                  onChange={(e) => setReportNote(e.target.value)}
                  placeholder="e.g. Side entrance locked, hours changed..."
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-0 focus:outline-none"
                />
                <div className="flex items-center justify-end gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant text-light-on-surface font-body text-label-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-sm cursor-pointer"
                  >
                    Send Report
                  </button>
                </div>
              </form>
            )}

            {/* Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() =>
                  navigate('map', {
                    buildingId: building.id,
                    originId: routeOriginId,
                    showRoute: true,
                  })
                }
                className="w-full sm:w-auto sm:flex-1 inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  directions
                </span>
                <span className="font-body text-label-lg">Open Route on Map</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate('map', {
                    buildingId: building.id,
                    originId: building.id,
                    showRoute: true,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-gutter-md py-gutter-sm rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px] text-[#0F766E]" aria-hidden="true">
                  trip_origin
                </span>
                <span className="font-body text-label-lg">Start Here</span>
              </button>
              <button
                type="button"
                disabled={reportSent}
                onClick={() => {
                  if (!reportSent) setReportOpen((prev) => !prev);
                }}
                className={`inline-flex items-center justify-center min-h-[44px] px-gutter-md py-gutter-sm rounded-full border font-body text-label-lg transition-colors duration-state-change ease-state-change whitespace-nowrap ${
                  reportSent
                    ? 'border-status-open bg-status-open-container text-on-status-open-container cursor-default'
                    : 'border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low cursor-pointer'
                }`}
              >
                <span>{reportSent ? 'Report Sent to Admin' : 'Report Issue'}</span>
              </button>
            </div>
          </div>
        </article>
        ) : (
          <div className="lg:col-span-5 flex items-center gap-gutter-sm pointer-events-none">
            <button
              type="button"
              onClick={() => setShowDetailCard(true)}
              aria-label={`Show details for ${building.name}`}
              className="pointer-events-auto inline-flex items-center gap-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-4 py-2 shadow-md hover:bg-light-surface-container-low text-light-on-surface font-body text-label-lg whitespace-nowrap cursor-pointer"
            >
              <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                #{Number(building.code)}
              </span>
              <span>{building.shortName} Details</span>
              <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                visibility
              </span>
            </button>
          </div>
        )}
      </main>

      <footer className="relative z-20 px-3 sm:px-page-margin pb-3 sm:pb-gutter-md flex justify-end pointer-events-none">
        <CollapsiblePillMorph
          expanded={showFrontOffice}
          align="right"
          expandedContent={
            <div className="inline-flex items-center gap-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl sm:rounded-full pl-3 sm:pl-gutter-md pr-2 py-1 sm:py-gutter-xs shadow-sm max-w-[calc(100vw-24px)]">
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Front Office: Main Lobby (ext. 100) · PIB (ext. 102)
              </span>
              <button
                type="button"
                onClick={() => setShowFrontOffice(false)}
                aria-label="Hide Front Office info"
                title="Hide Front Office"
                className="w-6 h-6 rounded-full hover:bg-light-surface-container-low flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface cursor-pointer active:scale-90 transition-[background-color,transform] duration-150"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  visibility_off
                </span>
              </button>
            </div>
          }
          collapsedContent={
            <button
              type="button"
              onClick={() => setShowFrontOffice(true)}
              aria-label="Show Front Office info"
              className="inline-flex items-center gap-1.5 bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-3.5 py-1.5 shadow-sm hover:bg-light-surface-container-low text-light-on-surface font-body text-label-sm whitespace-nowrap cursor-pointer active:scale-95 transition-[background-color,transform] duration-150"
            >
              <span className="material-symbols-outlined text-[15px] text-light-primary" aria-hidden="true">
                support_agent
              </span>
              <span>Front Office</span>
            </button>
          }
        />
      </footer>
    </div>
  );
}
