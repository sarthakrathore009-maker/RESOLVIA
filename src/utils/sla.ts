import type { IncidentCategory, IncidentPriority, IncidentStatus } from '../types/incident';

export function getSlaDurationMs(
  category: IncidentCategory,
  priority: IncidentPriority,
): number {
  if (priority === 'CRITICAL' && category === 'Wi-Fi') return 15 * 60 * 1000;
  if (priority === 'CRITICAL') return 30 * 60 * 1000;
  if (priority === 'HIGH') return 2 * 60 * 60 * 1000;
  if (priority === 'MEDIUM') return 6 * 60 * 60 * 1000;
  return 24 * 60 * 60 * 1000;
}

export function getSlaInfo(
  slaDeadline: number,
  status: IncidentStatus,
  now: number,
): { label: string; remainingMs: number; state: 'green' | 'yellow' | 'red' | 'completed' } {
  if (status === 'RESOLVED' || status === 'VERIFIED') {
    return { label: '—', remainingMs: 0, state: 'completed' };
  }

  const remainingMs = slaDeadline - now;
  const absSec = Math.floor(Math.abs(remainingMs) / 1000);
  const mins = Math.floor(absSec / 60);
  const secs = absSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  if (remainingMs <= 0) {
    return { label: `-${formatted}`, remainingMs, state: 'red' };
  }
  if (remainingMs <= 5 * 60 * 1000) {
    return { label: formatted, remainingMs, state: 'red' };
  }
  if (remainingMs <= 20 * 60 * 1000) {
    return { label: formatted, remainingMs, state: 'yellow' };
  }
  return { label: formatted, remainingMs, state: 'green' };
}