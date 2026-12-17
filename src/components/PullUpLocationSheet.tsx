import React, { useRef, useState } from 'react';
import { Building } from '../types';
import { ComputedRoute } from '../utils/campusRouter';
import { BuildingPhoto } from './BuildingPhoto';
import { StatusBadge } from './StatusBadge';

interface PullUpLocationSheetProps {
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  selectedBuilding: Building;
  sortedBuildings: Building[];
  routeOriginId: string;
  onChangeOrigin: (id: string) => void;
  onChangeDestination: (id: string) => void;
  onSwapEndpoints: () => void;
  showRouteOnMap: boolean;
  onSetShowRoute: (show: boolean) => void;
  computedRoute: ComputedRoute | null;
  onOpenDetails: () => void;
}

export function PullUpLocationSheet({
  expanded,
  onExpandedChange,
  selectedBuilding,
  sortedBuildings,
  routeOriginId,
  onChangeOrigin,
  onChangeDestination,
  onSwapEndpoints,
  showRouteOnMap,
  onSetShowRoute,
  computedRoute,
  onOpenDetails,
}: PullUpLocationSheetProps) {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const pointerStartY = useRef<number | null>(null);
  const movedRef = useRef(false);
  const startTimeRef = useRef(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerStartY.current = e.clientY;
    movedRef.current = false;
    startTimeRef.current = performance.now();
    setIsDragging(true);
    setDragY(0);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartY.current === null) return;
    const dy = e.clientY - pointerStartY.current;
    if (Math.abs(dy) > 5) {
      movedRef.current = true;
    }
    if (expanded) {
      // Allow pulling down smoothly (slight resistance if pulling up past top)
      setDragY(dy < 0 ? dy * 0.18 : Math.min(dy, 340));
    } else {
      // Allow pulling up smoothly
      setDragY(dy > 0 ? dy * 0.15 : Math.max(dy, -360));
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartY.current === null) return;
    const dy = e.clientY - pointerStartY.current;
    const elapsed = Math.max(1, performance.now() - startTimeRef.current);
    const velocity = dy / elapsed; // px per ms

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    pointerStartY.current = null;
    setIsDragging(false);
    setDragY(0);

    if (!movedRef.current) {
      // Simple tap on the tab toggles open/close
      onExpandedChange(!expanded);
      return;
    }

    if (expanded) {
      if (dy > 48 || velocity > 0.35) {
        onExpandedChange(false);
      }
    } else {
      if (dy < -42 || velocity < -0.35) {
        onExpandedChange(true);
      }
    }
  };

  // Collapsed peek height is 76px so only the pull-up tab peeks cleanly at bottom
  const transformStyle = isDragging
    ? expanded
      ? `translate3d(0, ${Math.max(0, dragY)}px, 0)`
      : `translate3d(0, calc(100% - 76px + ${dragY}px), 0)`
    : expanded
      ? 'translate3d(0, 0, 0)'
      : 'translate3d(0, calc(100% - 76px), 0)';

  return (
    <section
      aria-label="Selected Location Drawer"
      style={{ transform: transformStyle }}
      className={`lg:hidden fixed bottom-0 left-0 right-0 z-30 mx-auto w-full max-w-2xl bg-light-surface-container-lowest border-t border-x border-light-outline-variant rounded-t-3xl shadow-2xl pointer-events-auto ${
        isDragging
          ? 'transition-none'
          : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
      }`}
    >
      {/* Tactile Pull-Up Tab Handle (Drag or Tap) */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        aria-label={
          expanded
            ? `Collapse details for ${selectedBuilding.name}`
            : `Pull up details for ${selectedBuilding.name}`
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onExpandedChange(!expanded);
          }
        }}
        className="touch-none select-none cursor-grab active:cursor-grabbing px-4 pt-2.5 pb-3 border-b border-light-outline-variant/60 flex flex-col gap-2"
      >
        <div
          className="w-11 h-1.5 rounded-full bg-light-outline-variant mx-auto"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-2 min-h-[34px]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-mono-sm text-light-primary bg-light-secondary-container px-2 py-0.5 rounded-full tabular-nums shrink-0">
              #{Number(selectedBuilding.code)}
            </span>
            <h2 className="font-headline text-title-md text-light-on-surface truncate">
              {selectedBuilding.shortName}
            </h2>
            <StatusBadge status={selectedBuilding.status} />
          </div>

          <div className="flex items-center gap-1.5 shrink-0 text-light-on-surface-variant">
            <span className="font-body text-label-sm whitespace-nowrap">
              {expanded ? 'Pull down' : 'Pull up'}
            </span>
            <span
              className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${
                expanded ? 'rotate-180' : 'rotate-0'
              }`}
              aria-hidden="true"
            >
              keyboard_arrow_up
            </span>
          </div>
        </div>
      </div>

      {/* Scrollable Sheet Content */}
      <div
        aria-hidden={!expanded}
        inert={!expanded}
        className="max-h-[62dvh] overflow-y-auto px-4 pt-3 pb-5 flex flex-col gap-3"
      >
        <div className="flex items-start gap-3">
          <BuildingPhoto
            building={selectedBuilding}
            className="w-20 h-20 rounded-md object-cover shrink-0"
            iconSizeClass="text-headline-lg"
          />
          <div className="flex-1 min-w-0">
            <h3 className="font-headline text-title-md text-light-on-surface">
              {selectedBuilding.name}
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {selectedBuilding.landmark}
            </p>
            <p className="font-mono text-mono-sm text-light-on-surface mt-1 tabular-nums">
              {selectedBuilding.hours}
            </p>
          </div>
        </div>

        <p className="font-body text-body-md text-light-on-surface-variant bg-light-surface-container-low rounded-md px-3 py-2">
          {selectedBuilding.note}
        </p>

        {showRouteOnMap && computedRoute && (
          <div className="bg-light-secondary-container text-light-on-secondary-container rounded-md p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  directions_walk
                </span>
                <span className="font-body text-label-sm">Walking Route</span>
              </div>
              <button
                type="button"
                onClick={() => onSetShowRoute(false)}
                aria-label="Hide route"
                className="w-7 h-7 rounded-full hover:bg-black/10 flex items-center justify-center text-light-on-secondary-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="sheet-origin-select"
                  className="font-mono text-[11px] uppercase tracking-wide w-10 shrink-0 opacity-80"
                >
                  From
                </label>
                <select
                  id="sheet-origin-select"
                  aria-label="Starting building"
                  value={routeOriginId}
                  onChange={(e) => {
                    onChangeOrigin(e.target.value);
                    onSetShowRoute(true);
                  }}
                  className="flex-1 min-w-0 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface px-2.5 py-1.5 font-body text-label-sm focus:border-light-primary focus:outline-none cursor-pointer"
                >
                  {sortedBuildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      #{Number(b.code)} {b.shortName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onSwapEndpoints}
                  aria-label="Swap start and destination"
                  className="w-8 h-8 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    swap_vert
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="sheet-dest-select"
                  className="font-mono text-[11px] uppercase tracking-wide w-10 shrink-0 opacity-80"
                >
                  To
                </label>
                <select
                  id="sheet-dest-select"
                  aria-label="Destination building"
                  value={selectedBuilding.id}
                  onChange={(e) => onChangeDestination(e.target.value)}
                  className="flex-1 min-w-0 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface px-2.5 py-1.5 font-body text-label-sm focus:border-light-primary focus:outline-none cursor-pointer"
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

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onSetShowRoute(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              directions
            </span>
            <span className="font-body text-label-lg">
              {showRouteOnMap ? 'Route Active' : 'Get Directions'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeOrigin(selectedBuilding.id);
              onSetShowRoute(true);
            }}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full border transition-colors cursor-pointer whitespace-nowrap ${
              routeOriginId === selectedBuilding.id
                ? 'border-[#0F766E] bg-[#CCFBF1] text-[#0F766E]'
                : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
            }`}
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              trip_origin
            </span>
            <span className="font-body text-label-lg">
              {routeOriginId === selectedBuilding.id ? 'Start Point' : 'Start Here'}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenDetails}
            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="font-body text-label-lg">Details</span>
          </button>
        </div>

        {/* Compact Status Legend & Front Office inside Sheet Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 mt-1 border-t border-light-outline-variant/60 text-light-on-surface-variant font-body text-label-sm">
          <div className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-status-open" aria-hidden="true" />
              Open
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-status-event" aria-hidden="true" />
              Event
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-status-closed" aria-hidden="true" />
              Closed
            </span>
          </div>
          <span>Front Office: ext. 100 · PIB: ext. 102</span>
        </div>
      </div>
    </section>
  );
}
