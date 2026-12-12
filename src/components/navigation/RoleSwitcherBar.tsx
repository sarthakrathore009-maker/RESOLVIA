import React from 'react';
import { GraduationCap, RotateCcw, Shield, Wrench } from 'lucide-react';
import { useIncidents } from '../../context/IncidentContext';
import type { UserRole } from '../../types/incident';

const ROLES: Array<{ id: UserRole; label: string; icon: React.ReactNode }> = [
  { id: 'STUDENT', label: 'STUDENT', icon: <GraduationCap className="w-3.5 h-3.5" /> },
  { id: 'DUTY_OFFICER', label: 'DUTY OFFICER', icon: <Shield className="w-3.5 h-3.5" /> },
  { id: 'TECHNICIAN', label: 'TECHNICIAN', icon: <Wrench className="w-3.5 h-3.5" /> },
];

export const RoleSwitcherBar: React.FC = () => {
  const { activeRole, setActiveRole, resetDemoData } = useIncidents();

  return (
    <div className="sticky top-0 z-50 bg-[#0D1E36] text-white border-b border-white/10 px-4 py-1.5">
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] text-sky-200/80 font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="tracking-wider uppercase">RESOLVIA · Live Demo Switcher</span>
        </div>

        <div className="flex items-center bg-white/10 p-0.5 rounded-lg">
          {ROLES.map((role) => {
            const active = activeRole === role.id;
            return (
              <button
                key={role.id}
                onClick={() => setActiveRole(role.id)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold tracking-wide transition cursor-pointer ${
                  active
                    ? 'bg-white text-[#10243E] shadow-sm'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                {role.icon}
                {role.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={resetDemoData}
          title="Reset demo state"
          className="flex items-center gap-1.5 text-[11px] text-sky-200/80 hover:text-white px-2.5 py-1 rounded-md hover:bg-white/10 transition cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Reset Demo
        </button>
      </div>
    </div>
  );
};