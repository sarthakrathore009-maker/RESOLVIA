import React from 'react';
import { RoleSwitcherBar } from './components/navigation/RoleSwitcherBar';
import { IncidentProvider, useIncidents } from './context/IncidentContext';
import { CommandCenterPage } from './pages/officer/CommandCenterPage';
import { IncidentDetailsPage } from './pages/officer/IncidentDetailsPage';
import { StudentReportPage } from './pages/student/StudentReportPage';
import { TechnicianPortalPage } from './pages/technician/TechnicianPortalPage';

const AppShell: React.FC = () => {
  const { activeRole, selectedIncidentId, qrMode } = useIncidents();

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      {!qrMode && <RoleSwitcherBar />}

      {activeRole === 'DUTY_OFFICER' &&
        (selectedIncidentId ? <IncidentDetailsPage /> : <CommandCenterPage />)}

      {activeRole === 'STUDENT' && <StudentReportPage />}

      {activeRole === 'TECHNICIAN' && <TechnicianPortalPage />}
    </div>
  );
};

export function App() {
  return (
    <IncidentProvider>
      <AppShell />
    </IncidentProvider>
  );
}

export default App;