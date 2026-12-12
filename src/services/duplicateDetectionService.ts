import type { BuildingId, Incident, IncidentCategory } from '../types/incident';

export const DUPLICATE_WINDOW_MS = 4 * 60 * 60 * 1000; // 4 hours

const CLOSED_STATUSES = new Set(['RESOLVED', 'VERIFIED']);

export function findMatchingActiveIncident(
  incidents: Incident[],
  building: BuildingId,
  room: string,
  category: IncidentCategory,
  now = Date.now(),
): Incident | undefined {
  return incidents.find((inc) => {
    if (CLOSED_STATUSES.has(inc.status)) return false;
    const withinWindow = now - inc.createdAt <= DUPLICATE_WINDOW_MS;
    return (
      withinWindow &&
      inc.building === building &&
      inc.room.toLowerCase() === room.toLowerCase() &&
      inc.category === category
    );
  });
}