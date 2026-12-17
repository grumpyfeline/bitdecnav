import React, { useEffect, useMemo, useState } from 'react';
import { BuildingPhoto } from '../components/BuildingPhoto';
import { CampusDiagram3D } from '../components/CampusDiagram3D';
import { PullUpLocationSheet } from '../components/PullUpLocationSheet';
import { StatusBadge } from '../components/StatusBadge';
import { CollapsiblePillMorph } from '../components/TapPillTransitions';
import { TopNav } from '../components/TopNav';
import { useCampus } from '../context/CampusContext';
import { BuildingStatus } from '../types';
import { computeCampusRoute } from '../utils/campusRouter';

export function CampusMapView() {
  const {
    buildings,
    selectedBuildingId,
    selectBuilding,
    routeOriginId,
    setRouteOriginId,
    swapRouteEndpoints,
    showRouteOnMap,
    setShowRouteOnMap,
    navigate,
  } = useCampus();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BuildingStatus>('all');
  const [showExplorer, setShowExplorer] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [showInfoCard, setShowInfoCard] = useState(true);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [showFrontOffice, setShowFrontOffice] = useState(true);

  useEffect(() => {
    if (showRouteOnMap) {
      setMobileSheetOpen(true);
    }
  }, [showRouteOnMap]);

  const mainBuildings = useMemo(
    () =>
      searchQuery.trim()
        ? buildings
        : buildings.filter((b) => b.showOnMainMap || b.id === selectedBuildingId),
    [buildings, searchQuery, selectedBuildingId]
  );

  const filteredBuildings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mainBuildings.filter((b) => {
      const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
      const numCode = String(Number(b.code));
      const matchesQuery =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.shortName.toLowerCase().includes(q) ||
        b.legendName.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        numCode === q ||
        b.landmark.toLowerCase().includes(q) ||
        b.note.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [mainBuildings, searchQuery, statusFilter]);

  const selectedBuilding =
    buildings.find((b) => b.id === selectedBuildingId) || buildings[0];

  const sortedBuildings = useMemo(
    () => [...buildings].sort((a, b) => Number(a.code) - Number(b.code)),
    [buildings]
  );

  const computedRoute = useMemo(
    () => computeCampusRoute(buildings, routeOriginId, selectedBuilding.id),
    [buildings, routeOriginId, selectedBuilding.id]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (filteredBuildings.length > 0) {
      selectBuilding(filteredBuildings[0].id);
    }
  };

  return (
    <div className="relative w-full h-[100dvh] lg:h-auto lg:min-h-screen flex flex-col justify-between overflow-hidden lg:overflow-x-hidden">
      {/* Floating Top Navigation Bar */}
      <TopNav activeNav="map" showStaffShortcut />

      {/* Full-Bleed Interactive Semi-3D Campus Diagram Backdrop */}
      <CampusDiagram3D
        buildings={buildings}
        selectedBuildingId={selectedBuilding.id}
        originBuildingId={routeOriginId}
        computedRoutePoints={computedRoute?.points}
        showRoute={showRouteOnMap}
        statusFilter={statusFilter}
        mobileSheetOpen={mobileSheetOpen}
        onSelectBuilding={(id) => {
          selectBuilding(id);
          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setShowExplorer(false);
          }
        }}
      />

      {/* Floating Workspace Layer: Left Rail + Map Popover */}
      <main className="relative z-10 flex-1 px-3 sm:px-page-margin py-2.5 sm:py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-gutter-lg items-start pointer-events-none">
        {/* Left Floating Directory Rail */}
        {showExplorer ? (
          <aside
            aria-label="Campus Explorer Rail"
            className="lg:col-span-4 max-h-[54dvh] lg:max-h-[calc(100dvh-168px)] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-3 sm:p-gutter-md shadow-md flex flex-col gap-gutter-sm sm:gap-gutter-md pointer-events-auto"
          >
            {/* Explore Campus Header with Hide Toggle */}
            <div className="flex items-center justify-between gap-gutter-sm">
              <h1 className="font-headline text-title-md text-light-on-surface">
                Explore Campus
              </h1>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => navigate('buildings')}
                  className="font-body text-label-sm text-light-primary hover:underline cursor-pointer whitespace-nowrap"
                >
                  See all
                </button>
                <button
                  type="button"
                  onClick={() => setShowExplorer(false)}
                  aria-label="Hide Explore Campus menu"
                  title="Hide Explore Campus"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    visibility_off
                  </span>
                  <span>Hide</span>
                </button>
              </div>
            </div>

            {/* Search & Filter Row */}
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="flex items-center bg-light-surface-container-low border border-light-outline-variant rounded-full px-gutter-md py-gutter-xs focus-within:border-light-primary"
            >
              <span
                className="material-symbols-outlined text-light-on-surface-variant mr-gutter-sm"
                aria-hidden="true"
              >
                search
              </span>
              <input
                id="search-input-01"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search buildings or rooms"
                placeholder="Search #1–32, Cafelab, Auditorium, PIB..."
                className="w-full bg-transparent border-none focus:ring-0 focus:outline-none font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant py-gutter-xs"
              />
              <button
                type="submit"
                aria-label="Search"
                className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change cursor-pointer shrink-0"
              >
                <span className="font-body text-label-sm">Find</span>
              </button>
            </form>

            {/* Category Quick Icons */}
            <div className="flex flex-col gap-gutter-xs">
            <div
              className="flex flex-wrap items-center gap-gutter-xs"
              role="group"
              aria-label="Filter by status"
            >
              <button
                type="button"
                aria-pressed={statusFilter === 'all'}
                onClick={() => setStatusFilter('all')}
                className={`px-gutter-md py-gutter-xs rounded-full font-body text-label-sm cursor-pointer transition-colors duration-state-change ease-state-change ${
                  statusFilter === 'all'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                All ({mainBuildings.length})
              </button>
              <button
                type="button"
                aria-pressed={statusFilter === 'open'}
                onClick={() => setStatusFilter('open')}
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-body text-label-sm cursor-pointer transition-colors duration-state-change ease-state-change ${
                  statusFilter === 'open'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-status-open" aria-hidden="true" />
                Open
              </button>
              <button
                type="button"
                aria-pressed={statusFilter === 'event'}
                onClick={() => setStatusFilter('event')}
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-body text-label-sm cursor-pointer transition-colors duration-state-change ease-state-change ${
                  statusFilter === 'event'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-status-event" aria-hidden="true" />
                Event
              </button>
              <button
                type="button"
                aria-pressed={statusFilter === 'closed'}
                onClick={() => setStatusFilter('closed')}
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-body text-label-sm cursor-pointer transition-colors duration-state-change ease-state-change ${
                  statusFilter === 'closed'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-status-closed" aria-hidden="true" />
                Closed
              </button>
            </div>
          </div>

          {/* Campus Building List */}
          <div className="flex flex-col gap-gutter-xs max-h-[340px] overflow-y-auto pr-0.5">
            {filteredBuildings.length === 0 ? (
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md text-center flex flex-col items-center gap-gutter-sm">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  No campus buildings match your search or status filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-body text-label-sm cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              filteredBuildings.map((b) => {
                const isSelected = b.id === selectedBuilding.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      selectBuilding(b.id);
                      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                        setShowExplorer(false);
                      }
                    }}
                    className={`w-full text-left rounded-md p-gutter-sm flex items-center justify-between gap-gutter-sm cursor-pointer transition-colors duration-state-change ease-state-change border ${
                      isSelected
                        ? 'bg-light-secondary-container border-light-primary'
                        : 'bg-light-surface-container-low hover:bg-light-surface-container border-light-outline-variant'
                    }`}
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <BuildingPhoto
                        building={b}
                        className="w-11 h-11 rounded-sm object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <h2 className="font-headline text-title-md text-light-on-surface truncate">
                          <span className="font-mono text-mono-sm text-light-primary mr-1.5 tabular-nums">
                            #{Number(b.code)}
                          </span>
                          {b.name}
                        </h2>
                        <p className="font-body text-body-md text-light-on-surface-variant truncate">
                          {b.status === 'closed'
                            ? b.hours
                            : b.status === 'event'
                              ? b.note.replace('Hosting: ', '').split('.')[0]
                              : `${b.landmark.split('·')[0].trim()} · ${b.hoursShort}`}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={b.status} />
                  </button>
                );
              })
            )}
          </div>
        </aside>
        ) : (
          <div className="lg:col-span-4 flex items-start pointer-events-none">
            <button
              type="button"
              onClick={() => setShowExplorer(true)}
              aria-label="Show Explore Campus menu"
              className="pointer-events-auto inline-flex items-center gap-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-3.5 sm:px-4 py-1.5 sm:py-2 min-h-[40px] shadow-md hover:bg-light-surface-container-low text-light-on-surface font-body text-label-sm sm:text-label-lg whitespace-nowrap cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
                menu_open
              </span>
              <span>Explore Campus</span>
            </button>
          </div>
        )}

        {/* Desktop Floating Map Popover Card (hidden below lg where PullUpLocationSheet takes over) */}
        <div className="hidden lg:flex lg:col-span-8 flex-col lg:items-end justify-between gap-gutter-lg">
          {showInfoCard ? (
            <article
              id="map-popover-card"
              className="w-full lg:max-w-sm lg:max-h-[calc(100dvh-180px)] lg:overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-3 sm:p-gutter-md shadow-lg flex flex-col gap-gutter-sm pointer-events-auto lg:mt-2 xl:mt-gutter-xl"
            >
              <div className="flex items-center justify-between gap-gutter-sm pb-1 border-b border-light-outline-variant/60">
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Selected Location
                </span>
                <button
                  type="button"
                  onClick={() => setShowInfoCard(false)}
                  aria-label="Hide building details card"
                  title="Hide details"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    visibility_off
                  </span>
                  <span>Hide</span>
                </button>
              </div>
              <div className="flex items-start gap-gutter-md">
                <BuildingPhoto
                  building={selectedBuilding}
                  className="w-20 h-20 rounded-md object-cover shrink-0"
                  iconSizeClass="text-headline-lg"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-gutter-xs">
                    <h2 className="font-headline text-title-md text-light-on-surface">
                      <span className="font-mono text-mono-sm text-light-primary mr-1.5 tabular-nums">
                        #{Number(selectedBuilding.code)}
                      </span>
                      {selectedBuilding.name}
                    </h2>
                    <StatusBadge status={selectedBuilding.status} />
                  </div>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {selectedBuilding.landmark}
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface mt-gutter-xs tabular-nums">
                  {selectedBuilding.hours}
                </p>
              </div>
            </div>

            <p className="font-body text-body-md text-light-on-surface-variant bg-light-surface-container-low rounded-md px-gutter-sm py-gutter-xs">
              {selectedBuilding.note}
            </p>

            {showRouteOnMap && computedRoute && (
              <div className="bg-light-secondary-container text-light-on-secondary-container rounded-md p-gutter-sm flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="material-symbols-outlined text-[18px]"
                      aria-hidden="true"
                    >
                      directions_walk
                    </span>
                    <span className="font-body text-label-sm">
                      Walking Route
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRouteOnMap(false)}
                    aria-label="Hide route"
                    title="Hide route"
                    className="w-6 h-6 rounded-full hover:bg-black/10 flex items-center justify-center text-light-on-secondary-container cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="route-origin-select"
                      className="font-mono text-[11px] uppercase tracking-wide w-10 shrink-0 opacity-80"
                    >
                      From
                    </label>
                    <select
                      id="route-origin-select"
                      aria-label="Starting building"
                      value={routeOriginId}
                      onChange={(e) => {
                        setRouteOriginId(e.target.value);
                        setShowRouteOnMap(true);
                      }}
                      className="flex-1 min-w-0 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface px-2 py-1 font-body text-label-sm focus:border-light-primary focus:outline-none cursor-pointer"
                    >
                      {sortedBuildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          #{Number(b.code)} {b.shortName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={swapRouteEndpoints}
                      aria-label="Swap start and destination"
                      title="Swap start and destination"
                      className="w-7 h-7 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        swap_vert
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="route-dest-select"
                      className="font-mono text-[11px] uppercase tracking-wide w-10 shrink-0 opacity-80"
                    >
                      To
                    </label>
                    <select
                      id="route-dest-select"
                      aria-label="Destination building"
                      value={selectedBuilding.id}
                      onChange={(e) => selectBuilding(e.target.value, true)}
                      className="flex-1 min-w-0 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface px-2 py-1 font-body text-label-sm focus:border-light-primary focus:outline-none cursor-pointer"
                    >
                      {sortedBuildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          #{Number(b.code)} {b.shortName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <p className="font-body text-label-sm tabular-nums pt-0.5">
                  {computedRoute.sameBuilding
                    ? 'Same location selected — choose another building to route.'
                    : `${computedRoute.summary} · ${computedRoute.viaSummary}`}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-gutter-xs">
              <button
                type="button"
                onClick={() => setShowRouteOnMap(true)}
                className="flex-1 inline-flex items-center justify-center gap-1 min-h-[38px] px-3 py-gutter-xs rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  directions
                </span>
                <span className="font-body text-label-sm">
                  {showRouteOnMap ? 'Route Active' : 'Get Directions'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRouteOriginId(selectedBuilding.id);
                  setShowRouteOnMap(true);
                }}
                title="Set selected building as route starting point"
                className={`inline-flex items-center justify-center gap-1 min-h-[38px] px-3 py-gutter-xs rounded-full border transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap ${
                  routeOriginId === selectedBuilding.id
                    ? 'border-[#0F766E] bg-[#CCFBF1] text-[#0F766E]'
                    : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  trip_origin
                </span>
                <span className="font-body text-label-sm">
                  {routeOriginId === selectedBuilding.id ? 'Start Point' : 'Start Here'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigate('detail', { buildingId: selectedBuilding.id })}
                className="inline-flex items-center justify-center min-h-[38px] px-3 py-gutter-xs rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change cursor-pointer whitespace-nowrap"
              >
                <span className="font-body text-label-sm">Details</span>
              </button>
            </div>
          </article>
          ) : (
            <button
              type="button"
              onClick={() => setShowInfoCard(true)}
              aria-label={`Show details for ${selectedBuilding.name}`}
              className="pointer-events-auto lg:mt-gutter-xl inline-flex items-center gap-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-4 py-2 shadow-md hover:bg-light-surface-container-low text-light-on-surface font-body text-label-lg whitespace-nowrap cursor-pointer transition-colors"
            >
              <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                #{Number(selectedBuilding.code)}
              </span>
              <span>{selectedBuilding.shortName}</span>
              <StatusBadge status={selectedBuilding.status} />
            </button>
          )}
        </div>
      </main>

      {/* Mobile & Tablet Pull-Up Tab Drawer for Selected Location */}
      <PullUpLocationSheet
        expanded={mobileSheetOpen}
        onExpandedChange={setMobileSheetOpen}
        selectedBuilding={selectedBuilding}
        sortedBuildings={sortedBuildings}
        routeOriginId={routeOriginId}
        onChangeOrigin={(id) => setRouteOriginId(id)}
        onChangeDestination={(id) => selectBuilding(id, true)}
        onSwapEndpoints={swapRouteEndpoints}
        showRouteOnMap={showRouteOnMap}
        onSetShowRoute={(show) => setShowRouteOnMap(show)}
        computedRoute={computedRoute}
        onOpenDetails={() => navigate('detail', { buildingId: selectedBuilding.id })}
      />

      {/* Desktop Bottom Floating Legend & Front Office Strip */}
      <footer className="hidden lg:flex relative z-20 px-page-margin pb-gutter-md flex-wrap items-center justify-between gap-gutter-md pointer-events-none">
        <CollapsiblePillMorph
          expanded={showLegend}
          align="left"
          expandedContent={
            <div className="inline-flex flex-wrap items-center gap-2.5 sm:gap-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-full pl-3 sm:pl-gutter-md pr-2 py-1 sm:py-gutter-xs shadow-sm">
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Legend:
              </span>
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-status-open" aria-hidden="true" />
                <span className="font-body text-label-sm">Open</span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-status-event" aria-hidden="true" />
                <span className="font-body text-label-sm">Event</span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-status-closed" aria-hidden="true" />
                <span className="font-body text-label-sm">Closed</span>
              </span>
              <button
                type="button"
                onClick={() => setShowLegend(false)}
                aria-label="Hide status legend"
                title="Hide legend"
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
              onClick={() => setShowLegend(true)}
              aria-label="Show status legend"
              className="inline-flex items-center gap-1.5 bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-3.5 py-1.5 shadow-sm hover:bg-light-surface-container-low text-light-on-surface font-body text-label-sm whitespace-nowrap cursor-pointer active:scale-95 transition-[background-color,transform] duration-150"
            >
              <span className="material-symbols-outlined text-[15px] text-light-primary" aria-hidden="true">
                visibility
              </span>
              <span>Legend</span>
            </button>
          }
        />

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
