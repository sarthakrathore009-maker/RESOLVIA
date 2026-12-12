import React from 'react';
import type { IncidentPriority, IncidentStatus } from '../../types/incident';
import { getSlaInfo } from '../../utils/sla';

export const PriorityBadge: React.FC<{ priority: IncidentPriority }> = ({ priority }) => {
  const styles: Record<IncidentPriority, string> = {
    CRITICAL: 'bg-[#FEECEF] text-[#D92D4B]',
    HIGH: 'bg-[#FEF3E6] text-[#D97706]',
    MEDIUM: 'bg-[#EBF4FF] text-[#2563EB]',
    LOW: 'bg-[#F1F5F9] text-[#64748B]',
  };

  const label = priority.charAt(0) + priority.slice(1).toLowerCase();

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${styles[priority]}`}
    >
      {label}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: IncidentStatus }> = ({ status }) => {
  const config: Record<IncidentStatus, { label: string; cls: string }> = {
    REPORTED: { label: 'Awaiting dispatch', cls: 'bg-[#EDF4FF] text-[#3563A9]' },
    ASSIGNED: { label: 'Assigned', cls: 'bg-[#EDF4FF] text-[#3563A9]' },
    DISPATCHED: { label: 'Dispatched', cls: 'bg-[#E0F2FE] text-[#0369A1]' },
    ACCEPTED: { label: 'Accepted', cls: 'bg-[#E0F2FE] text-[#0369A1]' },
    ON_THE_WAY: { label: 'On the way', cls: 'bg-[#E0F2FE] text-[#0284C7]' },
    IN_PROGRESS: { label: 'In progress', cls: 'bg-[#EDF4FF] text-[#2563EB]' },
    RESOLVED: { label: 'Resolved', cls: 'bg-[#E8F8F0] text-[#15803D]' },
    VERIFIED: { label: 'Verified', cls: 'bg-[#DCFCE7] text-[#166534]' },
    REOPENED: { label: 'Reopened', cls: 'bg-[#FEF3E6] text-[#B45309]' },
    ESCALATED: { label: 'Escalated', cls: 'bg-[#FEECEF] text-[#D92D4B]' },
  };

  const item = config[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${item.cls}`}
    >
      {item.label}
    </span>
  );
};

export const SlaText: React.FC<{
  slaDeadline: number;
  status: IncidentStatus;
  now: number;
}> = ({ slaDeadline, status, now }) => {
  const info = getSlaInfo(slaDeadline, status, now);
  const colorMap = {
    red: 'text-[#D92D4B] font-semibold',
    yellow: 'text-[#D97706] font-medium',
    green: 'text-[#475569] font-medium',
    completed: 'text-[#94A3B8]',
  };
  return <span className={`tabular-nums text-xs ${colorMap[info.state]}`}>{info.label}</span>;
};