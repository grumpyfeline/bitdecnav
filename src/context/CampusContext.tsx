import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_BUILDINGS,
  INITIAL_EVENTS,
  INITIAL_LOGS,
  INITIAL_REPORTS,
} from '../data/initialData';
import {
  Building,
  BuildingStatus,
  CampusEvent,
  StaffSession,
  StatusLogEntry,
  ViewName,
  VisitorReport,
} from '../types';

const STORAGE_KEY = 'bitdecnav_state_v10';

interface StoredState {
  buildings: Building[];
  events: CampusEvent[];
  logs: StatusLogEntry[];
  reports: VisitorReport[];
  staffSession: StaffSession | null;
}

interface CampusContextValue {
  view: ViewName;
  navigate: (
    view: ViewName,
    opts?: { buildingId?: string; originId?: string; showRoute?: boolean }
  ) => void;
  selectedBuildingId: string;
  selectBuilding: (id: string, showRoute?: boolean) => void;
  routeOriginId: string;
  setRouteOriginId: (id: string) => void;
  swapRouteEndpoints: () => void;
  showRouteOnMap: boolean;
  setShowRouteOnMap: (show: boolean) => void;
  buildings: Building[];
  events: CampusEvent[];
  logs: StatusLogEntry[];
  reports: VisitorReport[];
  staffSession: StaffSession | null;
  witaTime: string;
  updateBuildingStatus: (buildingId: string, status: BuildingStatus, customNote?: string) => void;
  publishEvent: (payload: {
    title: string;
    venueId: string;
    startTime: string;
    endTime: string;
    audience: string;
    markVenueEvent?: boolean;
  }) => void;
  submitVisitorReport: (buildingId: string, note: string) => void;
  resolveReport: (reportId: string) => void;
  loginStaff: (email: string) => void;
  logoutStaff: () => void;
  resetAllData: () => void;
}

const CampusContext = createContext<CampusContextValue | null>(null);

function formatCurrentWita(): string {
  try {
    const now = new Date();
    const formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Makassar',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
    return `${formatted} WITA`;
  } catch {
    return '09:18 WITA';
  }
}

function loadInitialState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      if (
        Array.isArray(parsed.buildings) &&
        parsed.buildings.length > 0 &&
        Array.isArray(parsed.events) &&
        Array.isArray(parsed.logs) &&
        Array.isArray(parsed.reports)
      ) {
        return {
          buildings: parsed.buildings,
          events: parsed.events,
          logs: parsed.logs,
          reports: parsed.reports,
          staffSession: parsed.staffSession ?? null,
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    buildings: INITIAL_BUILDINGS,
    events: INITIAL_EVENTS,
    logs: INITIAL_LOGS,
    reports: INITIAL_REPORTS,
    staffSession: null,
  };
}

const STATUS_LABELS: Record<BuildingStatus, string> = {
  open: 'Open',
  closed: 'Closed',
  event: 'Event',
};

export function CampusProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoredState>(loadInitialState);
  const [view, setView] = useState<ViewName>('map');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('cafelab');
  const [routeOriginId, setRouteOriginId] = useState<string>('gapura-bhagawan');
  const [showRouteOnMap, setShowRouteOnMap] = useState<boolean>(false);
  const [witaTime, setWitaTime] = useState<string>(formatCurrentWita);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setWitaTime(formatCurrentWita());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  const navigate = (
    nextView: ViewName,
    opts?: { buildingId?: string; originId?: string; showRoute?: boolean }
  ) => {
    if (opts?.buildingId) {
      setSelectedBuildingId(opts.buildingId);
    }
    if (opts?.originId) {
      setRouteOriginId(opts.originId);
    }
    if (typeof opts?.showRoute === 'boolean') {
      setShowRouteOnMap(opts.showRoute);
    } else if (nextView === 'map' && !opts?.buildingId) {
      setShowRouteOnMap(false);
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectBuilding = (id: string, showRoute?: boolean) => {
    setSelectedBuildingId(id);
    if (typeof showRoute === 'boolean') {
      setShowRouteOnMap(showRoute);
    }
  };

  const swapRouteEndpoints = () => {
    const prevDest = selectedBuildingId;
    const prevOrig = routeOriginId;
    setRouteOriginId(prevDest);
    setSelectedBuildingId(prevOrig);
    setShowRouteOnMap(true);
  };

  const updateBuildingStatus = (
    buildingId: string,
    status: BuildingStatus,
    customNote?: string
  ) => {
    const nowTime = formatCurrentWita();
    const actor = state.staffSession?.name || 'Adati';

    setState((prev) => {
      const target = prev.buildings.find((b) => b.id === buildingId);
      if (!target) return prev;

      const prevLabel = STATUS_LABELS[target.status];
      const nextLabel = STATUS_LABELS[status];

      const defaultOverride =
        status === 'open'
          ? `Confirmed Open · ${target.hoursShort}`
          : status === 'closed'
            ? customNote?.trim() || `Manual closure set at ${nowTime}`
            : customNote?.trim() || `Active campus event in progress`;

      const nextNote =
        customNote?.trim() ||
        (status === 'open'
          ? `Open and operating normally as of ${nowTime}.`
          : status === 'closed'
            ? `Temporarily closed (${nowTime}). Visit Main Lobby Desk (ext. 100) for assistance.`
            : `Hosting a live campus event. Check Today's Events for schedule details.`);

      const updatedBuildings = prev.buildings.map((b) =>
        b.id === buildingId
          ? {
              ...b,
              status,
              lastUpdated: nowTime,
              note: nextNote,
              overrideNote: defaultOverride,
            }
          : b
      );

      const logMessage =
        target.status === status
          ? `${target.shortName}: Confirmed ${nextLabel}${customNote?.trim() ? ` (${customNote.trim()})` : ''}`
          : `${target.shortName}: ${prevLabel} → ${nextLabel}${customNote?.trim() ? ` (${customNote.trim()})` : ''}`;

      const newLog: StatusLogEntry = {
        id: `log-${Date.now()}`,
        buildingId: target.id,
        buildingName: target.shortName,
        message: logMessage,
        timestamp: nowTime,
        actor,
      };

      return {
        ...prev,
        buildings: updatedBuildings,
        logs: [newLog, ...prev.logs].slice(0, 12),
      };
    });
  };

  const publishEvent = (payload: {
    title: string;
    venueId: string;
    startTime: string;
    endTime: string;
    audience: string;
    markVenueEvent?: boolean;
  }) => {
    const actor = state.staffSession?.name || 'Adati';
    const nowTime = formatCurrentWita();

    setState((prev) => {
      const venue = prev.buildings.find((b) => b.id === payload.venueId);
      const venueName = venue?.name || 'Campus Venue';
      const isPublic = payload.audience !== 'Residents Only';
      const newEvent: CampusEvent = {
        id: `evt-${Date.now()}`,
        title: payload.title.trim(),
        venueId: payload.venueId,
        venueName,
        organiser: `${actor} (Staff Portal)`,
        audience: payload.audience,
        isPublic,
        timing: payload.markVenueEvent ? 'now' : 'upcoming',
        startTime: payload.startTime.replace(/\s*WITA$/i, '').trim(),
        endTime: payload.endTime.toUpperCase().includes('WITA')
          ? payload.endTime.trim()
          : `${payload.endTime.trim()} WITA`,
      };

      const updatedBuildings = prev.buildings.map((b) => {
        if (b.id !== payload.venueId) return b;
        return {
          ...b,
          status: payload.markVenueEvent ? ('event' as BuildingStatus) : b.status,
          lastUpdated: nowTime,
          eventDetail: `${payload.markVenueEvent ? 'Currently hosting' : 'Upcoming event'}: ${newEvent.title} (${newEvent.startTime} – ${newEvent.endTime}, ${newEvent.organiser}).`,
          note: payload.markVenueEvent
            ? `Hosting: ${newEvent.title} until ${newEvent.endTime}.`
            : b.note,
          overrideNote: payload.markVenueEvent
            ? `Active Event until ${newEvent.endTime}`
            : b.overrideNote,
        };
      });

      const newLog: StatusLogEntry = {
        id: `log-${Date.now()}`,
        buildingId: payload.venueId,
        buildingName: venue?.shortName || venueName,
        message: `Scheduled event at ${venue?.shortName || venueName}: ${newEvent.title}`,
        timestamp: nowTime,
        actor,
      };

      return {
        ...prev,
        events: [newEvent, ...prev.events],
        buildings: updatedBuildings,
        logs: [newLog, ...prev.logs].slice(0, 12),
      };
    });
  };

  const submitVisitorReport = (buildingId: string, note: string) => {
    const nowTime = formatCurrentWita();
    setState((prev) => {
      const building = prev.buildings.find((b) => b.id === buildingId);
      if (!building) return prev;
      const newReport: VisitorReport = {
        id: `rep-${Date.now()}`,
        buildingId: building.id,
        buildingName: building.name,
        note: note.trim() || 'Visitor flagged outdated hours or access info',
        createdAt: nowTime,
        resolved: false,
      };
      return {
        ...prev,
        reports: [newReport, ...prev.reports],
      };
    });
  };

  const resolveReport = (reportId: string) => {
    const nowTime = formatCurrentWita();
    const actor = state.staffSession?.name || 'Adati';
    setState((prev) => {
      const target = prev.reports.find((r) => r.id === reportId);
      const updatedReports = prev.reports.map((r) =>
        r.id === reportId ? { ...r, resolved: true } : r
      );
      const newLog: StatusLogEntry | null = target
        ? {
            id: `log-${Date.now()}`,
            buildingId: target.buildingId,
            buildingName: target.buildingName,
            message: `Resolved visitor report for ${target.buildingName}`,
            timestamp: nowTime,
            actor,
          }
        : null;
      return {
        ...prev,
        reports: updatedReports,
        logs: newLog ? [newLog, ...prev.logs].slice(0, 12) : prev.logs,
      };
    });
  };

  const loginStaff = (email: string) => {
    const localPart = email.split('@')[0] || 'Adati';
    const cleanName = localPart
      .split(/[._-]/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
    setState((prev) => ({
      ...prev,
      staffSession: {
        name: cleanName || 'Adati',
        email,
        role: 'Campus Admin',
      },
    }));
  };

  const logoutStaff = () => {
    setState((prev) => ({
      ...prev,
      staffSession: null,
    }));
  };

  const resetAllData = () => {
    const fresh: StoredState = {
      buildings: INITIAL_BUILDINGS,
      events: INITIAL_EVENTS,
      logs: INITIAL_LOGS,
      reports: INITIAL_REPORTS,
      staffSession: state.staffSession,
    };
    setState(fresh);
  };

  return (
    <CampusContext.Provider
      value={{
        view,
        navigate,
        selectedBuildingId,
        selectBuilding,
        routeOriginId,
        setRouteOriginId,
        swapRouteEndpoints,
        showRouteOnMap,
        setShowRouteOnMap,
        buildings: state.buildings,
        events: state.events,
        logs: state.logs,
        reports: state.reports,
        staffSession: state.staffSession,
        witaTime,
        updateBuildingStatus,
        publishEvent,
        submitVisitorReport,
        resolveReport,
        loginStaff,
        logoutStaff,
        resetAllData,
      }}
    >
      {children}
    </CampusContext.Provider>
  );
}

export function useCampus(): CampusContextValue {
  const ctx = useContext(CampusContext);
  if (!ctx) {
    throw new Error('useCampus must be used inside CampusProvider');
  }
  return ctx;
}
