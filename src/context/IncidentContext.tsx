import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { CAMPUS_BUILDINGS, CATEGORIES, MOCK_TECHNICIANS } from '../data/campusConfig';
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
const RAW_API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://resolvia-pxyy.onrender.com' : '');
const API_BASE = RAW_API_BASE.replace(/\/+$/, '');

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
  prefillLocation: {
    building?: BuildingId;
    room?: string;
    category?: IncidentCategory;
  };
  qrMode: boolean;
  liveNotification: { action: string; incident: Incident } | null;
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
  const [activeRole, setActiveRole] = useState<UserRole>(() => {
    const role = new URLSearchParams(window.location.search).get('role');
    if (role === 'student') return 'STUDENT';
    if (role === 'technician') return 'TECHNICIAN';
    return 'DUTY_OFFICER';
  });
  const [qrMode, setQrMode] = useState(
    () => new URLSearchParams(window.location.search).get('qr') === '1',
  );
  const [officerTab, setOfficerTab] = useState<OfficerTab>('overview');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [lastSubmittedToken, setLastSubmittedToken] = useState<string | null>(null);
  const [prefillLocation, setPrefillLocation] = useState<{
    building?: BuildingId;
    room?: string;
    category?: IncidentCategory;
  }>({});
  const [pendingTechToken, setPendingTechToken] = useState<string | null>(null);
  const [liveNotification, setLiveNotification] = useState<{
    action: string;
    incident: Incident;
  } | null>(null);
  const notificationTimer = useRef<number | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roleParam = params.get('role');
    const buildingParam = params.get('building');
    const roomParam = params.get('room');
    const categoryParam = params.get('category');
    const building = (Object.keys(CAMPUS_BUILDINGS) as BuildingId[]).find(
      (item) => item === buildingParam,
    );
    const category = CATEGORIES.find((item) => item === categoryParam);
    const room =
      building && roomParam && CAMPUS_BUILDINGS[building].includes(roomParam)
        ? roomParam
        : undefined;

    if (roleParam === 'student') setActiveRole('STUDENT');
    if (roleParam === 'technician') setActiveRole('TECHNICIAN');
    if (roleParam === 'officer') setActiveRole('DUTY_OFFICER');
    if (params.get('qr') === '1') setQrMode(true);
    setPendingTechToken(params.get('token'));

    if (building || category) {
      setPrefillLocation({
        building,
        room,
        category,
      });
    }
  }, []);

  useEffect(() => {
    if (!pendingTechToken) return;
    const matched = incidents.find((incident) => incident.techMagicToken === pendingTechToken);
    if (!matched) return;
    setActiveRole('TECHNICIAN');
    setSelectedIncidentId(matched.id);
  }, [incidents, pendingTechToken]);

  useEffect(() => {
    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let initialConnectTimer: number | null = null;
    let receivedSocketState = false;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = API_BASE
        ? `${API_BASE.replace(/^http/, 'ws')}/ws`
        : `${protocol}//${window.location.host}/ws`;
      const connection = new WebSocket(wsUrl);
      socket = connection;
      connection.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as {
            type?: string;
            incidents?: Incident[];
            event?: { action?: string; incident?: Incident | null };
          };
          if (message.type === 'PING') return;
          if (
            (message.type === 'SYNC_STATE' || message.type === 'INCIDENTS_UPDATED') &&
            Array.isArray(message.incidents)
          ) {
            receivedSocketState = true;
            setIncidents(message.incidents);
          }
          const action = message.event?.action;
          const incident = message.event?.incident;
          if (
            (action === 'REPORT_SUBMITTED' || action === 'ALSO_AFFECTED') &&
            incident
          ) {
            setLastSubmittedToken(incident.token);
            setLiveNotification({ action, incident });
            if (notificationTimer.current !== null) {
              window.clearTimeout(notificationTimer.current);
            }
            notificationTimer.current = window.setTimeout(
              () => setLiveNotification(null),
              5000,
            );
          }
        } catch (error) {
          console.error('Unable to process live incident update.', error);
        }
      };
      connection.onclose = () => {
        if (!disposed) reconnectTimer = window.setTimeout(connect, 2000);
      };
      connection.onerror = () => connection.close();
    };

    fetch(`${API_BASE}/api/incidents`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Incident sync failed (${response.status}).`);
        return (await response.json()) as { incidents?: Incident[] };
      })
      .then((result) => {
        if (!disposed && !receivedSocketState && Array.isArray(result.incidents)) {
          setIncidents(result.incidents);
        }
      })
      .catch((error: unknown) => {
        console.error('Incident server unavailable; using local incident data.', error);
        if (!disposed && !receivedSocketState) setIncidents(loadStoredIncidents());
      });

    initialConnectTimer = window.setTimeout(connect, 0);
    return () => {
      disposed = true;
      if (initialConnectTimer !== null) window.clearTimeout(initialConnectTimer);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (notificationTimer.current !== null) {
        window.clearTimeout(notificationTimer.current);
      }
      socket?.close();
    };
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

  const syncMutation = (
    path: string,
    method: 'POST' | 'PATCH',
    body?: Record<string, unknown>,
    optimisticId?: string,
  ) => {
    void fetch(`${API_BASE}/api/incidents${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Incident update failed (${response.status}).`);
        }
        return (await response.json()) as {
          incident?: Incident;
          incidents?: Incident[];
        };
      })
      .then((result) => {
        const updatedIncident = result.incident;
        if (updatedIncident) {
          setIncidents((previous) => [
            updatedIncident,
            ...previous.filter(
              (incident) =>
                incident.id !== updatedIncident.id &&
                incident.id !== optimisticId,
            ),
          ]);
          setLastSubmittedToken(updatedIncident.token);
        } else if (Array.isArray(result.incidents)) {
          setIncidents(result.incidents);
        }
      })
      .catch((error: unknown) => {
        console.error(`Unable to sync incident update at ${path}.`, error);
      });
  };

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
      syncMutation(
        '/report',
        'POST',
        { ...input, reporterId: reporter },
        existing.id,
      );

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
    syncMutation(
      '/report',
      'POST',
      { ...input, reporterId: reporter },
      created.id,
    );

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
    syncMutation(`/${incidentId}/also-affected`, 'POST', {}, incidentId);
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
    syncMutation(`/${incidentId}/assign`, 'PATCH', { technicianId }, incidentId);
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
    syncMutation(`/${incidentId}/dispatch`, 'PATCH', { technicianId }, incidentId);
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
    syncMutation(`/${incidentId}/escalate`, 'POST', {}, incidentId);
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
    syncMutation(`/${incidentId}/notes`, 'POST', { text: trimmed }, incidentId);
  };

  const updateIncidentStatus = (incidentId: string, status: IncidentStatus) => {
    const current = Date.now();
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId ? { ...inc, status, updatedAt: current } : inc,
      ),
    );
    syncMutation(`/${incidentId}/status`, 'PATCH', { status }, incidentId);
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
    syncMutation(
      `/${incidentId}/resolve`,
      'PATCH',
      { notes, afterPhoto },
      incidentId,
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
    syncMutation(`/${incidentId}/verify`, 'PATCH', { confirmed }, incidentId);
  };

  const resetDemoData = () => {
    const fresh = createInitialIncidents();
    setIncidents(fresh);
    setLastSubmittedToken(null);
    setSelectedIncidentId(null);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    syncMutation('/reset', 'POST');
  };

  const value: IncidentContextValue = {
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
    qrMode,
    liveNotification,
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
  };

  return <IncidentContext.Provider value={value}>{children}</IncidentContext.Provider>;
};

export function useIncidents(): IncidentContextValue {
  const ctx = useContext(IncidentContext);
  if (!ctx) throw new Error('useIncidents must be used inside IncidentProvider');
  return ctx;
}