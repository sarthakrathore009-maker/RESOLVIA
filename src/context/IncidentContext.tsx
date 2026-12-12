import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { MOCK_TECHNICIANS } from '../data/campusConfig';
import { createInitialIncidents } from '../data/mockData';
import { findMatchingActiveIncident } from '../services/duplicateDetectionService';
import { calculatePriority } from '../services/priorityService';
import {
  generateIncidentToken,
  generateTechMagicToken,
  routeDepartment,
} from '../services/routingService';
import type {
  BuildingId,
  Incident,
  IncidentCategory,
  IncidentStatus,
  NewReportInput,
  OfficerTab,
  SubmitReportResult,
  Technician,
  UserRole,
} from '../types/incident';
import { getSlaDurationMs } from '../utils/sla';

const STORAGE_KEY = 'resolvia_incidents_v2';

interface IncidentContextValue {
  incidents: Incident[];
  technicians: Technician[];
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  officerTab: OfficerTab;
  setOfficerTab: (tab: OfficerTab) => void;
  selectedIncidentId: string | null;
  setSelectedIncidentId: (id: string | null) => void;
  lastSubmittedToken: string | null;
  prefillLocation: { building?: BuildingId; room?: string };
  now: number;
  submitReport: (input: NewReportInput) => SubmitReportResult;
  markAlsoAffected: (incidentId: string) => Incident | undefined;
  assignTechnician: (incidentId: string, technicianId: string) => void;
  dispatchTechnician: (incidentId: string, technicianId?: string) => void;
  escalateIncident: (incidentId: string) => void;
  addInternalNote: (incidentId: string, text: string) => void;
  updateIncidentStatus: (incidentId: string, status: IncidentStatus) => void;
  resolveIncident: (
    incidentId: string,
    notes: string,
    afterPhoto?: string,
  ) => void;
  verifyResolution: (incidentId: string, confirmed: boolean) => void;
  resetDemoData: () => void;
}

const IncidentContext = createContext<IncidentContextValue | undefined>(undefined);

function loadStoredIncidents(): Incident[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialIncidents();
    const parsed = JSON.parse(raw) as Incident[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : createInitialIncidents();
  } catch {
    return createInitialIncidents();
  }
}

export const IncidentProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [incidents, setIncidents] = useState<Incident[]>(loadStoredIncidents);
  const [activeRole, setActiveRole] = useState<UserRole>('DUTY_OFFICER');
  const [officerTab, setOfficerTab] = useState<OfficerTab>('overview');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [lastSubmittedToken, setLastSubmittedToken] = useState<string | null>(null);
  const [prefillLocation, setPrefillLocation] = useState<{
    building?: BuildingId;
    room?: string;
  }>({});
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roleParam = params.get('role');
    const buildingParam = params.get('building') as BuildingId | null;
    const roomParam = params.get('room');

    if (roleParam === 'student') setActiveRole('STUDENT');
    if (roleParam === 'technician') setActiveRole('TECHNICIAN');
    if (roleParam === 'officer') setActiveRole('DUTY_OFFICER');

    if (buildingParam || roomParam) {
      setPrefillLocation({
        building: buildingParam ?? undefined,
        room: roomParam ?? undefined,
      });
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(incidents));
    } catch {
      // Ignore quota errors
    }
  }, [incidents]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      setIncidents((prev) => {
        let changed = false;
        const next = prev.map((inc) => {
          const isClosed = inc.status === 'RESOLVED' || inc.status === 'VERIFIED';
          if (!isClosed && inc.status !== 'ESCALATED' && current > inc.slaDeadline) {
            changed = true;
            return { ...inc, status: 'ESCALATED' as IncidentStatus, updatedAt: current };
          }
          return inc;
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const submitReport = (input: NewReportInput): SubmitReportResult => {
    const current = Date.now();
    const reporter = input.reporterId ?? `stu-${Math.floor(1000 + Math.random() * 9000)}`;
    const existing = findMatchingActiveIncident(
      incidents,
      input.building,
      input.room,
      input.category,
      current,
    );

    if (existing) {
      const nextAffected = existing.affectedCount + 1;
      const nextReports = existing.reportsMerged + 1;
      const { priority, reason } = calculatePriority({
        category: existing.category,
        affectedCount: nextAffected,
        room: existing.room,
        recurring: existing.recurring,
      });

      const updated: Incident = {
        ...existing,
        affectedCount: nextAffected,
        reportsMerged: nextReports,
        priority,
        priorityReason: reason,
        reporterIds: [...existing.reporterIds, reporter],
        beforePhoto: existing.beforePhoto ?? input.beforePhoto,
        updatedAt: current,
      };

      setIncidents((prev) => prev.map((item) => (item.id === existing.id ? updated : item)));
      setLastSubmittedToken(updated.token);

      return { incident: updated, merged: true, surgeDetected: nextAffected >= 5 };
    }

    const department = routeDepartment(input.category);
    const { priority, reason } = calculatePriority({
      category: input.category,
      affectedCount: 1,
      room: input.room,
    });
    const token = generateIncidentToken(input.room).replace('CP-', 'RES-');
    const titleMap: Record<IncidentCategory, string> = {
      'Wi-Fi': 'Wi-Fi Connectivity Failure',
      Electricity: 'Power / Electrical Issue',
      Equipment: 'Classroom Equipment Fault',
      Furniture: 'Damaged Furniture Reported',
      Water: 'Water / Plumbing Leak',
      Other: 'Campus Facility Issue',
    };

    const created: Incident = {
      id: `inc-${current}`,
      token,
      title: input.description.trim().slice(0, 42) || titleMap[input.category],
      description:
        input.description.trim() || `${input.category} issue reported in ${input.room}.`,
      category: input.category,
      building: input.building,
      room: input.room,
      location: `${input.building} · ${input.room}`,
      priority,
      priorityReason: reason,
      status: 'REPORTED',
      department,
      affectedCount: 1,
      reportsMerged: 1,
      reporterIds: [reporter],
      createdAt: current,
      updatedAt: current,
      slaDeadline: current + getSlaDurationMs(input.category, priority),
      beforePhoto: input.beforePhoto,
      internalNotes: [],
    };

    setIncidents((prev) => [created, ...prev]);
    setLastSubmittedToken(created.token);

    return { incident: created, merged: false, surgeDetected: false };
  };

  const markAlsoAffected = (incidentId: string): Incident | undefined => {
    const target = incidents.find((i) => i.id === incidentId);
    if (!target) return undefined;

    const current = Date.now();
    const nextAffected = target.affectedCount + 1;
    const nextReports = target.reportsMerged + 1;
    const { priority, reason } = calculatePriority({
      category: target.category,
      affectedCount: nextAffected,
      room: target.room,
      recurring: target.recurring,
    });

    const updated: Incident = {
      ...target,
      affectedCount: nextAffected,
      reportsMerged: nextReports,
      priority,
      priorityReason: reason,
      reporterIds: [...target.reporterIds, `stu-${Math.floor(1000 + Math.random() * 9000)}`],
      updatedAt: current,
    };

    setIncidents((prev) => prev.map((i) => (i.id === incidentId ? updated : i)));
    setLastSubmittedToken(updated.token);
    return updated;
  };

  const assignTechnician = (incidentId: string, technicianId: string) => {
    const tech = MOCK_TECHNICIANS.find((t) => t.id === technicianId);
    if (!tech) return;
    const current = Date.now();

    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              status: inc.status === 'REPORTED' || inc.status === 'ESCALATED' ? 'ASSIGNED' : inc.status,
              assignedTechnicianId: tech.id,
              assignedTechnicianName: tech.name,
              assignedAt: current,
              updatedAt: current,
            }
          : inc,
      ),
    );
  };

  const dispatchTechnician = (incidentId: string, technicianId?: string) => {
    const current = Date.now();
    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== incidentId) return inc;
        const resolvedTechId = technicianId ?? inc.assignedTechnicianId ?? MOCK_TECHNICIANS[0].id;
        const tech = MOCK_TECHNICIANS.find((t) => t.id === resolvedTechId);
        return {
          ...inc,
          status: 'DISPATCHED',
          assignedTechnicianId: tech?.id ?? inc.assignedTechnicianId,
          assignedTechnicianName: tech?.name ?? inc.assignedTechnicianName,
          assignedAt: inc.assignedAt ?? current,
          dispatchedAt: current,
          techMagicToken: inc.techMagicToken ?? generateTechMagicToken(inc.token),
          updatedAt: current,
        };
      }),
    );
  };

  const escalateIncident = (incidentId: string) => {
    const current = Date.now();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              status: 'ESCALATED',
              priority: 'CRITICAL',
              updatedAt: current,
            }
          : inc,
      ),
    );
  };

  const addInternalNote = (incidentId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const current = Date.now();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              internalNotes: [
                ...(inc.internalNotes ?? []),
                {
                  id: `note-${current}`,
                  text: trimmed,
                  author: 'Aditi Sharma',
                  createdAt: current,
                },
              ],
              updatedAt: current,
            }
          : inc,
      ),
    );
  };

  const updateIncidentStatus = (incidentId: string, status: IncidentStatus) => {
    const current = Date.now();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId ? { ...inc, status, updatedAt: current } : inc,
      ),
    );
  };

  const resolveIncident = (incidentId: string, notes: string, afterPhoto?: string) => {
    const current = Date.now();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              status: 'RESOLVED',
              resolutionNotes: notes,
              afterPhoto: afterPhoto ?? inc.afterPhoto,
              updatedAt: current,
            }
          : inc,
      ),
    );
  };

  const verifyResolution = (incidentId: string, confirmed: boolean) => {
    const current = Date.now();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              status: confirmed ? 'VERIFIED' : 'REOPENED',
              resolutionConfirmed: confirmed,
              updatedAt: current,
            }
          : inc,
      ),
    );
  };

  const resetDemoData = () => {
    const fresh = createInitialIncidents();
    setIncidents(fresh);
    setLastSubmittedToken(null);
    setSelectedIncidentId(null);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  };

  const value = useMemo<IncidentContextValue>(
    () => ({
      incidents,
      technicians: MOCK_TECHNICIANS,
      activeRole,
      setActiveRole,
      officerTab,
      setOfficerTab,
      selectedIncidentId,
      setSelectedIncidentId,
      lastSubmittedToken,
      prefillLocation,
      now,
      submitReport,
      markAlsoAffected,
      assignTechnician,
      dispatchTechnician,
      escalateIncident,
      addInternalNote,
      updateIncidentStatus,
      resolveIncident,
      verifyResolution,
      resetDemoData,
    }),
    [incidents, activeRole, officerTab, selectedIncidentId, lastSubmittedToken, prefillLocation, now],
  );

  return <IncidentContext.Provider value={value}>{children}</IncidentContext.Provider>;
};

export function useIncidents(): IncidentContextValue {
  const ctx = useContext(IncidentContext);
  if (!ctx) throw new Error('useIncidents must be used inside IncidentProvider');
  return ctx;
}