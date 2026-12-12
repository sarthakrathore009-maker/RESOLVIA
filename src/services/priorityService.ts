import { HIGH_IMPACT_ROOMS } from '../data/campusConfig';
import type { IncidentCategory, IncidentPriority } from '../types/incident';

const BASE_SEVERITY: Record<IncidentCategory, number> = {
  Electricity: 3,
  'Wi-Fi': 2,
  Water: 2,
  Equipment: 1,
  Furniture: 0,
  Other: 0,
};

export function calculatePriority(params: {
  category: IncidentCategory;
  affectedCount: number;
  room: string;
  recurring?: boolean;
}): { priority: IncidentPriority; reason: string } {
  const { category, affectedCount, room, recurring } = params;
  const highImpactRoom = HIGH_IMPACT_ROOMS.has(room);

  let score = BASE_SEVERITY[category];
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
  return {
    priority: 'LOW',
    reason: `Low: Minor maintenance issue in ${room}.`,
  };
}