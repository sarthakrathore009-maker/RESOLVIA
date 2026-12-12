import { CATEGORY_TO_DEPARTMENT } from '../data/campusConfig';
import type { Department, IncidentCategory } from '../types/incident';

export function routeDepartment(category: IncidentCategory): Department {
  return CATEGORY_TO_DEPARTMENT[category] ?? 'General Maintenance';
}

export function generateIncidentToken(room: string): string {
  const cleanRoom = room
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
  const num = Math.floor(100 + Math.random() * 900);
  return `CP-${cleanRoom || 'CAMP'}-${num}`;
}

export function generateTechMagicToken(incidentToken: string): string {
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `TECH-${incidentToken.replace('CP-', '')}-${rand}`;
}