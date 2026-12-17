export type BuildingStatus = 'open' | 'closed' | 'event';

export type BuildingCategory =
  | 'Dining & Cafe'
  | 'Academic & Halls'
  | 'Stay & Dorms'
  | 'Admin Offices';

export type ViewName =
  | 'map'
  | 'buildings'
  | 'detail'
  | 'events'
  | 'login'
  | 'dashboard';

export interface RoomInfo {
  name: string;
  floor: string;
}

export interface Building {
  id: string;
  code: string;
  name: string;
  shortName: string;
  category: BuildingCategory;
  categoryShort: string;
  status: BuildingStatus;
  landmark: string;
  landmarkDetail: string;
  hours: string;
  hoursShort: string;
  walkTime: string;
  walkDistance: string;
  walkSummary: string;
  lastUpdated: string;
  note: string;
  overrideNote?: string;
  eventDetail: string;
  photo?: string;
  icon: string;
  rooms: RoomInfo[];
  mapX: number;
  mapY: number;
  worldX: number;
  worldZ: number;
  secondaryWorldCoords?: Array<[number, number]>;
  routePath: string;
  routePoints: Array<[number, number]>;
  legendName: string;
  showOnMainMap: boolean;
  labelWidth: number;
}

export type EventTiming = 'now' | 'upcoming' | 'internal';

export interface CampusEvent {
  id: string;
  title: string;
  venueId: string;
  venueName: string;
  organiser: string;
  audience: string;
  isPublic: boolean;
  timing: EventTiming;
  startTime: string;
  endTime: string;
}

export interface StatusLogEntry {
  id: string;
  buildingId: string;
  buildingName: string;
  message: string;
  timestamp: string;
  actor: string;
}

export interface VisitorReport {
  id: string;
  buildingId: string;
  buildingName: string;
  note: string;
  createdAt: string;
  resolved: boolean;
}

export interface StaffSession {
  name: string;
  email: string;
  role: string;
}
