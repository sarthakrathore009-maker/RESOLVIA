export type UserRole = 'DUTY_OFFICER' | 'STUDENT' | 'TECHNICIAN';

export type OfficerTab = 'overview' | 'incidents' | 'escalated' | 'settings';

export type IncidentCategory =
  | 'Wi-Fi'
  | 'Electricity'
  | 'Equipment'
  | 'Furniture'
  | 'Water'
  | 'Other';

export type IncidentPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type IncidentStatus =
  | 'REPORTED'
  | 'ASSIGNED'
  | 'DISPATCHED'
  | 'ACCEPTED'
  | 'ON_THE_WAY'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'VERIFIED'
  | 'REOPENED'
  | 'ESCALATED';

export type Department =
  | 'IT Department'
  | 'Electrical'
  | 'AV Support'
  | 'Facilities'
  | 'General Maintenance';

export type BuildingId =
  | 'Academic Block'
  | 'Science Block'
  | 'Residence Hall'
  | 'Library'
  | 'Student Center'
  | 'Sports Complex';

export interface Technician {
  id: string;
  name: string;
  department: Department;
  specialty: string;
  activeJobs: number;
  etaMinutes: number;
  phone: string;
  available: boolean;
}

export interface InternalNote {
  id: string;
  text: string;
  author: string;
  createdAt: number;
}

export interface Incident {
  id: string;
  token: string;
  title: string;
  description: string;
  category: IncidentCategory;
  building: BuildingId;
  room: string;
  location: string;
  priority: IncidentPriority;
  priorityReason: string;
  status: IncidentStatus;
  department: Department;
  affectedCount: number;
  reportsMerged: number;
  reporterIds: string[];
  assignedTechnicianId?: string;
  assignedTechnicianName?: string;
  assignedAt?: number;
  dispatchedAt?: number;
  techMagicToken?: string;
  createdAt: number;
  updatedAt: number;
  slaDeadline: number;
  beforePhoto?: string;
  afterPhoto?: string;
  resolutionNotes?: string;
  resolutionConfirmed?: boolean;
  recurring?: boolean;
  internalNotes?: InternalNote[];
}

export interface NewReportInput {
  building: BuildingId;
  room: string;
  category: IncidentCategory;
  description: string;
  beforePhoto?: string;
  reporterId?: string;
}

export interface SubmitReportResult {
  incident: Incident;
  merged: boolean;
  surgeDetected: boolean;
}