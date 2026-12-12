import type {
  BuildingId,
  Department,
  IncidentCategory,
  Technician,
} from '../types/incident';

export const CAMPUS_NAME = 'Northfield Institute';

export const CAMPUS_BUILDINGS: Record<BuildingId, string[]> = {
  'Academic Block': [
    'Computer Lab 3',
    'Lecture Theatre 2',
    'Seminar Room 104',
    'AI Research Lab',
  ],
  'Science Block': ['B12', 'Physics Lab 1', 'Chemistry Wing 204'],
  'Residence Hall': ['L2', 'Hostel Block A - 302', 'Common Room'],
  Library: ['East Wing', 'Silent Reading Hall', 'Digital Archive'],
  'Student Center': ['Main Cafeteria', 'Auditorium', 'Club Lounge'],
  'Sports Complex': ['Indoor Court', 'Gymnasium', 'Locker Area'],
};

export const HIGH_IMPACT_ROOMS = new Set([
  'Computer Lab 3',
  'Lecture Theatre 2',
  'B12',
  'AI Research Lab',
  'Auditorium',
]);

export const CATEGORIES: IncidentCategory[] = [
  'Wi-Fi',
  'Electricity',
  'Equipment',
  'Furniture',
  'Water',
  'Other',
];

export const CATEGORY_TO_DEPARTMENT: Record<IncidentCategory, Department> = {
  'Wi-Fi': 'IT Department',
  Electricity: 'Electrical',
  Equipment: 'AV Support',
  Furniture: 'Facilities',
  Water: 'Facilities',
  Other: 'General Maintenance',
};

export const MOCK_TECHNICIANS: Technician[] = [
  {
    id: 'tech-1',
    name: 'Rahul Verma',
    department: 'IT Department',
    specialty: 'IT Support · Network Troubleshooting',
    activeJobs: 1,
    etaMinutes: 8,
    phone: '+91 98260 11204',
    available: true,
  },
  {
    id: 'tech-2',
    name: 'Suresh Nair',
    department: 'Electrical',
    specialty: 'Electrical Systems · Power & Breakers',
    activeJobs: 2,
    etaMinutes: 12,
    phone: '+91 98260 33418',
    available: true,
  },
  {
    id: 'tech-3',
    name: 'Meena Kulkarni',
    department: 'Facilities',
    specialty: 'Facilities · Plumbing & Infrastructure',
    activeJobs: 1,
    etaMinutes: 15,
    phone: '+91 98260 44821',
    available: true,
  },
  {
    id: 'tech-4',
    name: 'Vikram Joshi',
    department: 'AV Support',
    specialty: 'AV Support · Projectors & Classroom Tech',
    activeJobs: 0,
    etaMinutes: 6,
    phone: '+91 98260 55902',
    available: true,
  },
];

export const QR_PRESETS: Array<{
  code: string;
  label: string;
  building: BuildingId;
  room: string;
  suggestedCategory: IncidentCategory;
}> = [
  {
    code: 'QR-AC-LAB3',
    label: 'Academic Block — Computer Lab 3',
    building: 'Academic Block',
    room: 'Computer Lab 3',
    suggestedCategory: 'Wi-Fi',
  },
  {
    code: 'QR-SB-B12',
    label: 'Science Block — B12',
    building: 'Science Block',
    room: 'B12',
    suggestedCategory: 'Electricity',
  },
  {
    code: 'QR-RH-L2',
    label: 'Residence Hall — L2',
    building: 'Residence Hall',
    room: 'L2',
    suggestedCategory: 'Water',
  },
  {
    code: 'QR-AC-LT2',
    label: 'Academic Block — Lecture Theatre 2',
    building: 'Academic Block',
    room: 'Lecture Theatre 2',
    suggestedCategory: 'Equipment',
  },
  {
    code: 'QR-LB-EW',
    label: 'Library — East Wing',
    building: 'Library',
    room: 'East Wing',
    suggestedCategory: 'Furniture',
  },
];