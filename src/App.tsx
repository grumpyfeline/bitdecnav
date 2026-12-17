import { CampusProvider, useCampus } from './context/CampusContext';
import { BuildingDetailView } from './views/BuildingDetailView';
import { BuildingsDirectoryView } from './views/BuildingsDirectoryView';
import { CampusMapView } from './views/CampusMapView';
import { StaffDashboardView } from './views/StaffDashboardView';
import { StaffLoginView } from './views/StaffLoginView';
import { TodaysEventsView } from './views/TodaysEventsView';

function AppShell() {
  const { view, staffSession } = useCampus();

  if (view === 'buildings') return <BuildingsDirectoryView />;
  if (view === 'detail') return <BuildingDetailView />;
  if (view === 'events') return <TodaysEventsView />;
  if (view === 'login') return <StaffLoginView />;
  if (view === 'dashboard') {
    return staffSession ? <StaffDashboardView /> : <StaffLoginView />;
  }
  return <CampusMapView />;
}

export default function App() {
  return (
    <CampusProvider>
      <AppShell />
    </CampusProvider>
  );
}
