import cors from 'cors';
import express from 'express';
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { WebSocket, WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 4000;
const DATA_FILE = new URL('./db.json', import.meta.url);
const DUPLICATE_WINDOW_MS = 4 * 60 * 60 * 1000;
const CLOSED_STATUSES = new Set(['RESOLVED', 'VERIFIED']);
const HIGH_IMPACT_ROOMS = new Set([
  'Computer Lab 3',
  'Lecture Theatre 2',
  'B12',
  'AI Research Lab',
  'Auditorium',
]);
const CATEGORY_TO_DEPARTMENT = {
  'Wi-Fi': 'IT Department',
  Electricity: 'Electrical',
  Equipment: 'AV Support',
  Furniture: 'Facilities',
  Water: 'Facilities',
  Other: 'General Maintenance',
};
const BUILDINGS = new Set([
  'Academic Block',
  'Science Block',
  'Residence Hall',
  'Library',
  'Student Center',
  'Sports Complex',
]);
const TECHNICIANS = [
  { id: 'tech-1', name: 'Rahul Verma', department: 'IT Department' },
  { id: 'tech-2', name: 'Suresh Nair', department: 'Electrical' },
  { id: 'tech-3', name: 'Meena Kulkarni', department: 'Facilities' },
  { id: 'tech-4', name: 'Vikram Joshi', department: 'AV Support' },
];
const CATEGORIES = new Set(Object.keys(CATEGORY_TO_DEPARTMENT));
const STATUSES = new Set([
  'REPORTED',
  'ASSIGNED',
  'DISPATCHED',
  'ACCEPTED',
  'ON_THE_WAY',
  'IN_PROGRESS',
  'RESOLVED',
  'VERIFIED',
  'REOPENED',
  'ESCALATED',
]);

function createSeedIncidents() {
  const now = Date.now();
  const min = 60 * 1000;

  return [
    {
      id: 'inc-lab3-wifi',
      token: 'RES-LAB3-042',
      title: 'Wi-Fi Connectivity Failure',
      description:
        "Lab computers connect to Wi-Fi but no pages load. We can't access the course portal.",
      category: 'Wi-Fi',
      building: 'Academic Block',
      room: 'Computer Lab 3',
      location: 'Computer Lab 3',
      priority: 'CRITICAL',
      priorityReason: 'Critical: 15 students affected in an active high-impact location.',
      status: 'REPORTED',
      department: 'IT Department',
      affectedCount: 15,
      reportsMerged: 15,
      reporterIds: Array.from({ length: 15 }, (_, i) => `stu-${i + 1}`),
      createdAt: now - 6 * min - 18 * 1000,
      updatedAt: now - 45 * 1000,
      slaDeadline: now + 3 * min + 42 * 1000,
      recurring: true,
      internalNotes: [],
    },
    {
      id: 'inc-sci-power',
      token: 'RES-B12-108',
      title: 'Power outage',
      description: 'Circuit breaker tripped across benches 1-4 in Science Block B12.',
      category: 'Electricity',
      building: 'Science Block',
      room: 'B12',
      location: 'Science Block · B12',
      priority: 'HIGH',
      priorityReason: 'High: Electricity disruption impacting 32 students.',
      status: 'ASSIGNED',
      department: 'Electrical',
      affectedCount: 32,
      reportsMerged: 9,
      reporterIds: Array.from({ length: 9 }, (_, i) => `stu-p${i + 1}`),
      assignedTechnicianId: 'tech-2',
      assignedTechnicianName: 'Suresh Nair',
      assignedAt: now - 12 * min,
      techMagicToken: 'TECH-B12-108A',
      createdAt: now - 45 * min,
      updatedAt: now - 10 * min,
      slaDeadline: now + 15 * min + 24 * 1000,
      internalNotes: [],
    },
    {
      id: 'inc-res-water',
      token: 'RES-L2-214',
      title: 'Water leak',
      description: 'Corridor drinking water cooler pipe leaking near L2 washroom.',
      category: 'Water',
      building: 'Residence Hall',
      room: 'L2',
      location: 'Residence Hall · L2',
      priority: 'HIGH',
      priorityReason: 'High: Water disruption impacting 8 students.',
      status: 'IN_PROGRESS',
      department: 'Facilities',
      affectedCount: 8,
      reportsMerged: 5,
      reporterIds: Array.from({ length: 5 }, (_, i) => `stu-w${i + 1}`),
      assignedTechnicianId: 'tech-3',
      assignedTechnicianName: 'Meena Kulkarni',
      assignedAt: now - 30 * min,
      dispatchedAt: now - 25 * min,
      techMagicToken: 'TECH-L2-214F',
      createdAt: now - 65 * min,
      updatedAt: now - 8 * min,
      slaDeadline: now + 24 * min + 16 * 1000,
      internalNotes: [],
    },
    {
      id: 'inc-lt2-proj',
      token: 'RES-LT2-309',
      title: 'Projector not working',
      description:
        'HDMI input not detecting laptop output on Lecture Theatre 2 ceiling projector.',
      category: 'Equipment',
      building: 'Academic Block',
      room: 'Lecture Theatre 2',
      location: 'Lecture Theatre 2',
      priority: 'MEDIUM',
      priorityReason: 'Medium: Equipment issue impacting 24 students.',
      status: 'REPORTED',
      department: 'AV Support',
      affectedCount: 24,
      reportsMerged: 6,
      reporterIds: Array.from({ length: 6 }, (_, i) => `stu-a${i + 1}`),
      createdAt: now - 20 * min,
      updatedAt: now - 12 * min,
      slaDeadline: now + 41 * min + 8 * 1000,
      internalNotes: [],
    },
    {
      id: 'inc-lib-desk',
      token: 'RES-LIB-087',
      title: 'Broken desk hinge',
      description: 'Reading table hinge loose on row 3 in Library East Wing.',
      category: 'Furniture',
      building: 'Library',
      room: 'East Wing',
      location: 'Library · East Wing',
      priority: 'LOW',
      priorityReason: 'Low: Minor maintenance issue in East Wing.',
      status: 'RESOLVED',
      department: 'Facilities',
      affectedCount: 3,
      reportsMerged: 2,
      reporterIds: ['stu-l1', 'stu-l2'],
      assignedTechnicianId: 'tech-3',
      assignedTechnicianName: 'Meena Kulkarni',
      createdAt: now - 190 * min,
      updatedAt: now - 35 * min,
      slaDeadline: now + 120 * min,
      resolutionNotes: 'Replaced hinge bolts and tested table stability.',
      internalNotes: [],
    },
    {
      id: 'inc-caf-ac',
      token: 'RES-CAF-401',
      title: 'HVAC cooling failure',
      description: 'Main cafeteria cooling unit blowing warm air.',
      category: 'Electricity',
      building: 'Student Center',
      room: 'Main Cafeteria',
      location: 'Student Center · Cafeteria',
      priority: 'HIGH',
      priorityReason: 'High: Overdue electrical cooling fault.',
      status: 'ESCALATED',
      department: 'Electrical',
      affectedCount: 44,
      reportsMerged: 11,
      reporterIds: Array.from({ length: 11 }, (_, i) => `stu-c${i + 1}`),
      createdAt: now - 150 * min,
      updatedAt: now - 20 * min,
      slaDeadline: now - 12 * min,
      internalNotes: [],
    },
    {
      id: 'inc-gym-water',
      token: 'RES-GYM-512',
      title: 'Locker water supply low',
      description: 'Low water pressure in Sports Complex locker area.',
      category: 'Water',
      building: 'Sports Complex',
      room: 'Locker Area',
      location: 'Sports Complex · Lockers',
      priority: 'MEDIUM',
      priorityReason: 'Medium: Overdue facilities ticket.',
      status: 'ESCALATED',
      department: 'Facilities',
      affectedCount: 19,
      reportsMerged: 4,
      reporterIds: ['stu-g1', 'stu-g2', 'stu-g3', 'stu-g4'],
      createdAt: now - 200 * min,
      updatedAt: now - 30 * min,
      slaDeadline: now - 8 * min,
      internalNotes: [],
    },
    {
      id: 'inc-ai-net',
      token: 'RES-AILAB-619',
      title: 'Ethernet port dead',
      description: 'Wall LAN switch ports 5-8 offline in AI Research Lab.',
      category: 'Wi-Fi',
      building: 'Academic Block',
      room: 'AI Research Lab',
      location: 'Academic Block · AI Lab',
      priority: 'HIGH',
      priorityReason: 'High: Network fault in active lab.',
      status: 'ESCALATED',
      department: 'IT Department',
      affectedCount: 41,
      reportsMerged: 7,
      reporterIds: Array.from({ length: 7 }, (_, i) => `stu-ai${i + 1}`),
      createdAt: now - 140 * min,
      updatedAt: now - 15 * min,
      slaDeadline: now - 4 * min,
      internalNotes: [],
    },
  ];
}

function persistIncidents() {
  writeFileSync(DATA_FILE, `${JSON.stringify({ incidents, seed: false }, null, 2)}\n`);
}

const storedData = existsSync(DATA_FILE)
  ? JSON.parse(readFileSync(DATA_FILE, 'utf8'))
  : null;
let incidents = storedData ? storedData.incidents : createSeedIncidents();
if (!Array.isArray(incidents)) throw new Error('server/db.json must contain an incidents array.');
if (!storedData || storedData.seed === true) {
  incidents = createSeedIncidents();
  persistIncidents();
}

function calculatePriority({ category, affectedCount, room, recurring }) {
  const baseSeverity = {
    Electricity: 3,
    'Wi-Fi': 2,
    Water: 2,
    Equipment: 1,
    Furniture: 0,
    Other: 0,
  };
  const highImpactRoom = HIGH_IMPACT_ROOMS.has(room);
  let score = baseSeverity[category];
  if (affectedCount >= 12) score += 4;
  else if (affectedCount >= 5) score += 2;
  else if (affectedCount >= 2) score += 1;
  if (highImpactRoom) score += 2;
  if (recurring) score += 1;

  if (score >= 7 || (affectedCount >= 10 && highImpactRoom)) {
    return {
      priority: 'CRITICAL',
      reason: `Critical: ${affectedCount} students affected in ${highImpactRoom ? 'an active high-impact location' : room}.`,
    };
  }
  if (score >= 4) {
    return {
      priority: 'HIGH',
      reason: `High: ${category} disruption impacting ${affectedCount} student${affectedCount === 1 ? '' : 's'}.`,
    };
  }
  if (score >= 2) {
    return {
      priority: 'MEDIUM',
      reason: `Medium: Standard ${category.toLowerCase()} issue logged in ${room}.`,
    };
  }
  return { priority: 'LOW', reason: `Low: Minor maintenance issue in ${room}.` };
}

function getSlaDurationMs(category, priority) {
  if (priority === 'CRITICAL' && category === 'Wi-Fi') return 15 * 60 * 1000;
  if (priority === 'CRITICAL') return 30 * 60 * 1000;
  if (priority === 'HIGH') return 2 * 60 * 60 * 1000;
  if (priority === 'MEDIUM') return 6 * 60 * 60 * 1000;
  return 24 * 60 * 60 * 1000;
}

function generateIncidentToken(room) {
  const cleanRoom = room.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const num = Math.floor(100 + Math.random() * 900);
  return `RES-${cleanRoom || 'CAMP'}-${num}`;
}

function generateTechMagicToken(incidentToken) {
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `TECH-${incidentToken.replace('CP-', '')}-${rand}`;
}

function broadcast(action, incident = null) {
  const message = JSON.stringify({ type: 'INCIDENTS_UPDATED', incidents, event: { action, incident } });
  for (const client of webSocketServer.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
}

function finishMutation(response, action, incident) {
  persistIncidents();
  broadcast(action, incident);
  response.json({ incident });
}

function getIncidentOr404(id, response) {
  const incident = incidents.find((item) => item.id === id);
  if (!incident) response.status(404).json({ error: 'Incident not found.' });
  return incident;
}

const app = express();
app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'] }));
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_request, response) => {
  response.json({
    status: 'ok',
    connectedClients: [...webSocketServer.clients].filter(
      (client) => client.readyState === WebSocket.OPEN,
    ).length,
  });
});

app.get('/api/incidents', (_request, response) => {
  response.json({ incidents });
});

app.post('/api/incidents/report', (request, response) => {
  const { building, room, category, description, beforePhoto, reporterId } = request.body ?? {};
  if (
    typeof building !== 'string' ||
    !BUILDINGS.has(building) ||
    typeof room !== 'string' ||
    !room.trim() ||
    !CATEGORIES.has(category) ||
    typeof description !== 'string' ||
    (reporterId !== undefined && typeof reporterId !== 'string') ||
    (beforePhoto !== undefined && typeof beforePhoto !== 'string')
  ) {
    return response.status(400).json({ error: 'Invalid report details.' });
  }

  const now = Date.now();
  const reporter = reporterId || `stu-${Math.floor(1000 + Math.random() * 9000)}`;
  const existing = incidents.find((incident) => {
    if (CLOSED_STATUSES.has(incident.status)) return false;
    return (
      now - incident.createdAt <= DUPLICATE_WINDOW_MS &&
      incident.building === building &&
      incident.room.toLowerCase() === room.toLowerCase() &&
      incident.category === category
    );
  });

  if (existing) {
    const affectedCount = existing.affectedCount + 1;
    const reportsMerged = existing.reportsMerged + 1;
    const { priority, reason } = calculatePriority({
      category: existing.category,
      affectedCount,
      room: existing.room,
      recurring: existing.recurring,
    });
    const updated = {
      ...existing,
      affectedCount,
      reportsMerged,
      priority,
      priorityReason: reason,
      reporterIds: [...existing.reporterIds, reporter],
      beforePhoto: existing.beforePhoto ?? beforePhoto,
      updatedAt: now,
    };
    incidents = incidents.map((incident) => (incident.id === existing.id ? updated : incident));
    persistIncidents();
    broadcast('ALSO_AFFECTED', updated);
    return response.json({ incident: updated, merged: true, surgeDetected: affectedCount >= 5 });
  }

  const titleMap = {
    'Wi-Fi': 'Wi-Fi Connectivity Failure',
    Electricity: 'Power / Electrical Issue',
    Equipment: 'Classroom Equipment Fault',
    Furniture: 'Damaged Furniture Reported',
    Water: 'Water / Plumbing Leak',
    Other: 'Campus Facility Issue',
  };
  const { priority, reason } = calculatePriority({ category, affectedCount: 1, room });
  const created = {
    id: `inc-${now}-${Math.random().toString(36).slice(2, 7)}`,
    token: generateIncidentToken(room),
    title: description.trim().slice(0, 42) || titleMap[category],
    description: description.trim() || `${category} issue reported in ${room}.`,
    category,
    building,
    room,
    location: `${building} · ${room}`,
    priority,
    priorityReason: reason,
    status: 'REPORTED',
    department: CATEGORY_TO_DEPARTMENT[category] ?? 'General Maintenance',
    affectedCount: 1,
    reportsMerged: 1,
    reporterIds: [reporter],
    createdAt: now,
    updatedAt: now,
    slaDeadline: now + getSlaDurationMs(category, priority),
    beforePhoto,
    internalNotes: [],
  };
  incidents = [created, ...incidents];
  persistIncidents();
  broadcast('REPORT_SUBMITTED', created);
  return response.json({ incident: created, merged: false, surgeDetected: false });
});

app.post('/api/incidents/:id/also-affected', (request, response) => {
  const target = getIncidentOr404(request.params.id, response);
  if (!target) return;
  const now = Date.now();
  const affectedCount = target.affectedCount + 1;
  const { priority, reason } = calculatePriority({
    category: target.category,
    affectedCount,
    room: target.room,
    recurring: target.recurring,
  });
  const updated = {
    ...target,
    affectedCount,
    reportsMerged: target.reportsMerged + 1,
    priority,
    priorityReason: reason,
    reporterIds: [
      ...target.reporterIds,
      `stu-${Math.floor(1000 + Math.random() * 9000)}`,
    ],
    updatedAt: now,
  };
  incidents = incidents.map((incident) => (incident.id === target.id ? updated : incident));
  finishMutation(response, 'ALSO_AFFECTED', updated);
});

app.patch('/api/incidents/:id/assign', (request, response) => {
  const target = getIncidentOr404(request.params.id, response);
  if (!target) return;
  const tech = TECHNICIANS.find((technician) => technician.id === request.body?.technicianId);
  if (!tech) return response.status(400).json({ error: 'Unknown technician.' });
  const now = Date.now();
  const updated = {
    ...target,
    status:
      target.status === 'REPORTED' || target.status === 'ESCALATED'
        ? 'ASSIGNED'
        : target.status,
    assignedTechnicianId: tech.id,
    assignedTechnicianName: tech.name,
    assignedAt: now,
    updatedAt: now,
  };
  incidents = incidents.map((incident) => (incident.id === target.id ? updated : incident));
  finishMutation(response, 'ASSIGNED', updated);
});

app.patch('/api/incidents/:id/dispatch', (request, response) => {
  const target = getIncidentOr404(request.params.id, response);
  if (!target) return;
  const technicianId =
    request.body?.technicianId ?? target.assignedTechnicianId ?? TECHNICIANS[0].id;
  const tech = TECHNICIANS.find((technician) => technician.id === technicianId);
  if (!tech) return response.status(400).json({ error: 'Unknown technician.' });
  const now = Date.now();
  const updated = {
    ...target,
    status: 'DISPATCHED',
    assignedTechnicianId: tech.id,
    assignedTechnicianName: tech.name,
    assignedAt: target.assignedAt ?? now,
    dispatchedAt: now,
    techMagicToken: target.techMagicToken ?? generateTechMagicToken(target.token),
    updatedAt: now,
  };
  incidents = incidents.map((incident) => (incident.id === target.id ? updated : incident));
  finishMutation(response, 'DISPATCHED', updated);
});

app.patch('/api/incidents/:id/status', (request, response) => {
  const target = getIncidentOr404(request.params.id, response);
  if (!target) return;
  const { status } = request.body ?? {};
  if (!STATUSES.has(status)) return response.status(400).json({ error: 'Invalid incident status.' });
  const updated = { ...target, status, updatedAt: Date.now() };
  incidents = incidents.map((incident) => (incident.id === target.id ? updated : incident));
  finishMutation(response, status, updated);
});

app.patch('/api/incidents/:id/resolve', (request, response) => {
  const target = getIncidentOr404(request.params.id, response);
  if (!target) return;
  const { notes, afterPhoto } = request.body ?? {};
  if (typeof notes !== 'string' || (afterPhoto !== undefined && typeof afterPhoto !== 'string')) {
    return response.status(400).json({ error: 'Invalid resolution details.' });
  }
  const updated = {
    ...target,
    status: 'RESOLVED',
    resolutionNotes: notes,
    ...(afterPhoto !== undefined ? { afterPhoto } : {}),
    updatedAt: Date.now(),
  };
  incidents = incidents.map((incident) => (incident.id === target.id ? updated : incident));
  finishMutation(response, 'RESOLVED', updated);
});

app.patch('/api/incidents/:id/verify', (request, response) => {
  const target = getIncidentOr404(request.params.id, response);
  if (!target) return;
  const { confirmed } = request.body ?? {};
  if (typeof confirmed !== 'boolean') {
    return response.status(400).json({ error: 'confirmed must be a boolean.' });
  }
  const updated = {
    ...target,
    status: confirmed ? 'VERIFIED' : 'REOPENED',
    resolutionConfirmed: confirmed,
    updatedAt: Date.now(),
  };
  incidents = incidents.map((incident) => (incident.id === target.id ? updated : incident));
  finishMutation(response, updated.status, updated);
});

app.post('/api/incidents/:id/escalate', (request, response) => {
  const target = getIncidentOr404(request.params.id, response);
  if (!target) return;
  const updated = {
    ...target,
    status: 'ESCALATED',
    priority: 'CRITICAL',
    updatedAt: Date.now(),
  };
  incidents = incidents.map((incident) => (incident.id === target.id ? updated : incident));
  finishMutation(response, 'ESCALATED', updated);
});

app.post('/api/incidents/:id/notes', (request, response) => {
  const target = getIncidentOr404(request.params.id, response);
  if (!target) return;
  const { text, author } = request.body ?? {};
  const trimmed = typeof text === 'string' ? text.trim() : '';
  if (!trimmed) return response.status(400).json({ error: 'Note text is required.' });
  const now = Date.now();
  const updated = {
    ...target,
    internalNotes: [
      ...(target.internalNotes ?? []),
      {
        id: `note-${now}`,
        text: trimmed,
        author: typeof author === 'string' && author.trim() ? author.trim() : 'Aditi Sharma',
        createdAt: now,
      },
    ],
    updatedAt: now,
  };
  incidents = incidents.map((incident) => (incident.id === target.id ? updated : incident));
  finishMutation(response, 'NOTE_ADDED', updated);
});

app.post('/api/incidents/reset', (_request, response) => {
  incidents = createSeedIncidents();
  persistIncidents();
  broadcast('RESET', null);
  response.json({ incidents });
});

const httpServer = createServer(app);
const webSocketServer = new WebSocketServer({ server: httpServer, path: '/ws' });
webSocketServer.on('connection', (socket) => {
  socket.send(JSON.stringify({ type: 'SYNC_STATE', incidents }));
});

const heartbeat = setInterval(() => {
  for (const client of webSocketServer.clients) {
    if (client.readyState === WebSocket.OPEN) client.ping();
  }
}, 25_000);
heartbeat.unref();

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`RESOLVIA API and WebSocket server listening on 0.0.0.0:${PORT}`);
});
