import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Flag,
  GitMerge,
  MapPin,
  MessageSquarePlus,
  Send,
  X,
} from 'lucide-react';
import { ResolviaLogo } from '../../components/common/ResolviaLogo';
import { StatusBadge } from '../../components/common/StatusBadges';
import { IncidentPhotoPreview } from '../../components/incidents/IncidentPhotoPreview';
import { useIncidents } from '../../context/IncidentContext';
import { CAMPUS_NAME } from '../../data/campusConfig';
import { getSlaDurationMs, getSlaInfo } from '../../utils/sla';

function formatClockTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatFullTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function formatDurationMs(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(remSec).padStart(2, '0')}`;
}

export const IncidentDetailsPage: React.FC = () => {
  const {
    incidents,
    technicians,
    selectedIncidentId,
    setSelectedIncidentId,
    setActiveRole,
    now,
    assignTechnician,
    dispatchTechnician,
    escalateIncident,
    addInternalNote,
  } = useIncidents();

  const incident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? incidents[0],
    [incidents, selectedIncidentId],
  );

  const recommendedTech = useMemo(
    () =>
      technicians.find((t) => t.department === incident.department) ?? technicians[0],
    [technicians, incident.department],
  );

  const [selectedTechId, setSelectedTechId] = useState<string>(
    incident.assignedTechnicianId ?? recommendedTech.id,
  );
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteText, setNoteText] = useState('');

  const chosenTech =
    technicians.find((t) => t.id === selectedTechId) ?? recommendedTech;

  const isAssigned = Boolean(incident.assignedTechnicianId);
  const isDispatched =
    Boolean(incident.dispatchedAt) ||
    incident.status === 'DISPATCHED' ||
    incident.status === 'ACCEPTED' ||
    incident.status === 'ON_THE_WAY' ||
    incident.status === 'IN_PROGRESS' ||
    incident.status === 'RESOLVED' ||
    incident.status === 'VERIFIED';

  const slaInfo = getSlaInfo(incident.slaDeadline, incident.status, now);
  const totalSlaMs = getSlaDurationMs(incident.category, incident.priority);
  const elapsedMs = Math.max(0, now - incident.createdAt);
  const progressPct = Math.min(100, Math.max(8, (elapsedMs / totalSlaMs) * 100));
  const isEscalated =
    incident.status === 'ESCALATED' ||
    (slaInfo.remainingMs <= 0 &&
      incident.status !== 'RESOLVED' &&
      incident.status !== 'VERIFIED');

  const handleAssign = () => {
    assignTechnician(incident.id, chosenTech.id);
  };

  const handleDispatch = () => {
    dispatchTechnician(incident.id, chosenTech.id);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    addInternalNote(incident.id, noteText);
    setNoteText('');
    setNoteModalOpen(false);
  };

  const activityItems = [
    {
      id: 'act-1',
      title: 'First complaint received',
      detail: `${incident.room} ${incident.category} outage reported by a student.`,
      time: formatClockTime(incident.createdAt),
      done: true,
    },
    {
      id: 'act-2',
      title: 'Additional reports merged',
      detail: `${incident.reportsMerged} reports now linked to ${incident.token}.`,
      time: formatClockTime(incident.createdAt + 3 * 60 * 1000),
      done: true,
    },
    {
      id: 'act-3',
      title: 'Priority increased',
      detail: `Incident promoted to ${incident.priority.charAt(0) + incident.priority.slice(1).toLowerCase()} after the report surge.`,
      time: formatClockTime(incident.createdAt + 5 * 60 * 1000),
      done: true,
    },
    {
      id: 'act-4',
      title: 'Incident assigned',
      detail: isAssigned
        ? `Assigned to ${incident.assignedTechnicianName}.`
        : `Assignment to ${chosenTech.name} is pending.`,
      time: incident.assignedAt ? formatClockTime(incident.assignedAt) : 'Pending',
      done: isAssigned,
    },
    {
      id: 'act-5',
      title: 'Technician dispatched',
      detail: isDispatched
        ? `${incident.assignedTechnicianName} dispatched · Token ${incident.techMagicToken ?? 'Active'}.`
        : 'Dispatch confirmation will appear here.',
      time: incident.dispatchedAt ? formatClockTime(incident.dispatchedAt) : 'Pending',
      done: isDispatched,
    },
    ...(incident.internalNotes ?? []).map((n) => ({
      id: n.id,
      title: `Internal note · ${n.author}`,
      detail: n.text,
      time: formatClockTime(n.createdAt),
      done: true,
    })),
  ];

  const techInitials = chosenTech.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2);

  return (
    <div className="min-h-[calc(100vh-36px)] bg-[#F4F7FB] flex flex-col">
      {/* Top Navigation Bar */}
      <header className="h-16 bg-white border-b border-[#E6EDF5] px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-5">
          <ResolviaLogo />
          <button
            onClick={() => setSelectedIncidentId(null)}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#526B8A] hover:text-[#10243E] transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Command Center
          </button>
        </div>

        <span className="hidden md:inline-block text-[10.5px] font-bold tracking-[0.16em] text-[#64748B] uppercase">
          Incident Workspace
        </span>

        <div className="flex items-center gap-4">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#D1FAE5] text-[10px] font-bold tracking-wider text-[#059669]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
            SYSTEM ONLINE
          </span>
          <div className="flex items-center gap-2 text-right">
            <MapPin className="w-3.5 h-3.5 text-[#64748B]" />
            <div className="leading-tight">
              <p className="text-[12px] font-semibold text-[#10243E]">{CAMPUS_NAME}</p>
              <p className="text-[9px] font-bold tracking-[0.12em] text-[#8FA2B8] uppercase text-left">
                Main Campus
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1260px] w-full mx-auto p-6 space-y-5">
        {/* Dark Navy Master Incident Hero Banner */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0E223D] via-[#132E52] to-[#134A7A] text-white p-6 shadow-md">
          {/* Glowing correlation glass rings on far right */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-[44%] hidden md:block">
            <svg viewBox="0 0 420 200" className="w-full h-full object-cover opacity-85" fill="none">
              <defs>
                <radialGradient id="wsGlow" cx="72%" cy="50%" r="55%">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#0E223D" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="wsRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.25" />
                </linearGradient>
              </defs>
              <rect width="420" height="200" fill="url(#wsGlow)" />
              <ellipse
                cx="310"
                cy="100"
                rx="110"
                ry="56"
                transform="rotate(-20 310 100)"
                stroke="url(#wsRing)"
                strokeWidth="16"
                strokeOpacity="0.55"
              />
              <ellipse
                cx="320"
                cy="112"
                rx="96"
                ry="48"
                transform="rotate(24 320 112)"
                stroke="url(#wsRing)"
                strokeWidth="12"
                strokeOpacity="0.7"
              />
            </svg>
          </div>

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10.5px] font-bold tracking-[0.12em] text-sky-200/80 uppercase">
                  Master Incident / {incident.token}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFE4E8] text-[#C81E3D] text-[10px] font-extrabold tracking-wider uppercase">
                  {incident.priority}
                </span>
                <StatusBadge status={incident.status} />
              </div>

              <h1 className="font-display text-[26px] sm:text-[32px] font-extrabold tracking-tight leading-tight">
                {incident.title}
              </h1>

              <p className="flex items-center gap-1.5 text-[13px] text-sky-100/90">
                <MapPin className="w-3.5 h-3.5 text-sky-300" />
                {incident.building} — {incident.room}
              </p>

              <p className="text-[11px] text-sky-200/65">
                Last updated today at {formatFullTime(incident.updatedAt)}
              </p>
            </div>

            {/* Merged Reports & Affected Students Glass Panel */}
            <div className="bg-[#0B1D36]/65 backdrop-blur-md border border-white/15 rounded-xl px-6 py-4 min-w-[300px] self-start lg:self-center">
              <div className="flex items-center gap-7">
                <div>
                  <p className="font-display text-[32px] font-extrabold leading-none">
                    {incident.reportsMerged}
                  </p>
                  <p className="text-[9.5px] font-bold tracking-[0.12em] text-sky-200/75 uppercase mt-1.5">
                    Reports Merged
                  </p>
                </div>
                <div className="h-10 w-px bg-white/15" />
                <div>
                  <p className="font-display text-[32px] font-extrabold leading-none">
                    {incident.affectedCount}
                  </p>
                  <p className="text-[9.5px] font-bold tracking-[0.12em] text-sky-200/75 uppercase mt-1.5">
                    Students Affected
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-sky-200/70 mt-3 pt-2.5 border-t border-white/10">
                Grouped into one master incident
              </p>
            </div>
          </div>
        </section>

        {/* Main 2-Column Workspace Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN (7 cols): Incident Evidence + Incident Activity */}
          <div className="lg:col-span-7 space-y-5">
            {/* Incident Evidence Card */}
            <div className="bg-white rounded-2xl border border-[#E6EDF5] p-5 shadow-[0_1px_2px_rgba(16,36,62,0.03)] space-y-4">
              <div>
                <h2 className="font-display text-[17px] font-bold text-[#10243E]">
                  Incident evidence
                </h2>
                <p className="text-[12px] text-[#7B8FA6]">
                  Original complaint and grouped reports
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <div className="md:col-span-5 space-y-1.5">
                  <IncidentPhotoPreview
                    src={incident.beforePhoto}
                    room={incident.room}
                    badgeText="Student Photo"
                    heightClass="h-44"
                  />
                  <p className="text-[11px] text-[#8FA2B8]">
                    Uploaded today at {formatClockTime(incident.createdAt)}
                  </p>
                </div>

                <div className="md:col-span-7 space-y-4">
                  <div>
                    <p className="text-[10px] font-bold tracking-[0.12em] text-[#8FA2B8] uppercase mb-1">
                      Original Complaint
                    </p>
                    <p className="text-[14px] font-semibold text-[#10243E] leading-snug">
                      &ldquo;{incident.description}&rdquo;
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F1F5F9]">
                    <div>
                      <p className="text-[9.5px] font-bold tracking-wider text-[#8FA2B8] uppercase">
                        Category
                      </p>
                      <p className="text-[12px] font-semibold text-[#10243E] mt-0.5">
                        {incident.category} · Issue
                      </p>
                    </div>
                    <div>
                      <p className="text-[9.5px] font-bold tracking-wider text-[#8FA2B8] uppercase">
                        First Reported
                      </p>
                      <p className="text-[12px] font-semibold text-[#10243E] mt-0.5">
                        Today, {formatClockTime(incident.createdAt)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9.5px] font-bold tracking-wider text-[#8FA2B8] uppercase">
                        Affected Group
                      </p>
                      <p className="text-[12px] font-semibold text-[#10243E] mt-0.5">
                        {incident.room}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#EDF4FC] border border-[#D8E7F9] px-3.5 py-2.5 flex items-start gap-2.5">
                    <GitMerge className="w-4 h-4 text-[#2E62A6] mt-0.5 shrink-0" />
                    <div className="text-[12px] leading-snug">
                      <p className="font-semibold text-[#1E4477]">
                        {incident.reportsMerged} similar reports grouped by{' '}
                        {incident.category} issue and room.
                      </p>
                      <p className="text-[#5B7BA3] text-[11px] mt-0.5">
                        Only the master incident is dispatched.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Incident Activity Audit Trail Card */}
            <div className="bg-white rounded-2xl border border-[#E6EDF5] p-5 shadow-[0_1px_2px_rgba(16,36,62,0.03)] space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-display text-[17px] font-bold text-[#10243E]">
                    Incident activity
                  </h2>
                  <p className="text-[12px] text-[#7B8FA6]">Chronological audit trail</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EDF4FC] text-[#3563A9] text-[10px] font-bold tracking-wider uppercase">
                  Today
                </span>
              </div>

              <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-[#E2EBF4]">
                {activityItems.map((item) => (
                  <div
                    key={item.id}
                    className="relative flex items-start justify-between gap-4"
                  >
                    <span
                      className={`absolute -left-5 top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-white ${
                        item.done ? 'bg-[#3B73B9]' : 'bg-[#CBD5E1]'
                      }`}
                    />
                    <div>
                      <p
                        className={`text-[13px] font-semibold ${
                          item.done ? 'text-[#10243E]' : 'text-[#64748B]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11.5px] text-[#7B8FA6] mt-0.5">{item.detail}</p>
                    </div>
                    <span className="text-[11px] font-medium text-[#8FA2B8] whitespace-nowrap">
                      {item.time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (5 cols): Technician Assignment + SLA Monitoring */}
          <div className="lg:col-span-5 space-y-5">
            {/* Technician Assignment Card */}
            <div className="bg-white rounded-2xl border border-[#E6EDF5] p-5 shadow-[0_1px_2px_rgba(16,36,62,0.03)] space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-[17px] font-bold text-[#10243E]">
                    Technician assignment
                  </h2>
                  <p className="text-[12px] text-[#7B8FA6]">
                    Choose a technician before sending the job.
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EDF4FC] text-[#2E62A6] text-[10px] font-bold tracking-wider uppercase">
                  Recommended
                </span>
              </div>

              {/* Recommended Technician Summary Card */}
              <div className="rounded-xl border border-[#E6EDF5] bg-[#FAFCFF] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#1B3A69] to-[#3B82F6] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {techInitials}
                    </div>
                    <div>
                      <p className="text-[14px] font-bold text-[#10243E]">
                        {chosenTech.name}
                      </p>
                      <p className="text-[11.5px] text-[#64748B]">
                        {chosenTech.specialty}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E8F8F0] text-[#15803D] text-[10px] font-bold tracking-wider uppercase">
                    Available
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11.5px] pt-2.5 border-t border-[#EDF2F8]">
                  <span className="font-semibold text-[#10243E]">
                    {chosenTech.activeJobs} Active Job{chosenTech.activeJobs === 1 ? '' : 's'}
                  </span>
                  <span className="text-[#64748B]">
                    Estimated response:{' '}
                    <strong className="text-[#10243E]">{chosenTech.etaMinutes} minutes</strong>
                  </span>
                </div>
              </div>

              {/* Select Technician Dropdown */}
              <div>
                <label className="block text-[11px] font-medium text-[#64748B] mb-1.5">
                  Select technician
                </label>
                <select
                  value={selectedTechId}
                  onChange={(e) => setSelectedTechId(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE6F2] bg-[#F7FAFD] px-3.5 py-2.5 text-[13px] font-medium text-[#10243E] focus:outline-none focus:border-[#2563EB]"
                >
                  {technicians.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.department}
                    </option>
                  ))}
                </select>
              </div>

              {/* Assign Technician Row */}
              <div className="flex items-center gap-3 pt-1">
                <button
                  onClick={handleAssign}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#13294B] hover:bg-[#1C3B6B] text-white text-[12.5px] font-bold transition cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {isAssigned && incident.assignedTechnicianId === chosenTech.id
                    ? 'Assigned'
                    : 'Assign Technician'}
                </button>
                <span className="text-[12px] text-[#7B8FA6]">
                  {isAssigned
                    ? `Assigned to ${incident.assignedTechnicianName}`
                    : 'Assignment pending'}
                </span>
              </div>

              {isDispatched ? (
                <div className="rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-[#166534] font-medium">
                    Job dispatched to {incident.assignedTechnicianName}.
                  </span>
                  <button
                    onClick={() => {
                      setSelectedIncidentId(incident.id);
                      setActiveRole('TECHNICIAN');
                    }}
                    className="text-[11.5px] font-bold text-[#13294B] underline cursor-pointer shrink-0"
                  >
                    Open Tech Portal →
                  </button>
                </div>
              ) : (
                <p className="text-[11.5px] text-[#7B8FA6] pt-2 border-t border-[#F1F5F9]">
                  Assign {chosenTech.name.split(' ')[0]} before dispatching this job.
                </p>
              )}
            </div>

            {/* SLA Monitoring Card */}
            <div className="bg-white rounded-2xl border border-[#E6EDF5] p-5 shadow-[0_1px_2px_rgba(16,36,62,0.03)] space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-display text-[17px] font-bold text-[#10243E]">
                    SLA monitoring
                  </h2>
                  <p className="text-[12px] text-[#7B8FA6]">
                    Critical first-response window
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FEECEF] text-[#D92D4B] text-[10px] font-bold tracking-wider uppercase">
                  {incident.priority}
                </span>
              </div>

              <div className="rounded-xl bg-[#EEF4FB] border border-[#DCE8F6] p-4 space-y-3">
                <div className="flex items-end justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <Clock
                        className={`w-4 h-4 ${
                          isEscalated ? 'text-[#D92D4B]' : 'text-[#3563A9]'
                        }`}
                      />
                      <span
                        className={`font-display text-[30px] font-extrabold leading-none tabular-nums ${
                          isEscalated ? 'text-[#D92D4B]' : 'text-[#10243E]'
                        }`}
                      >
                        {slaInfo.label}
                      </span>
                    </div>
                    <p className="text-[9.5px] font-bold tracking-[0.12em] text-[#64748B] uppercase mt-1.5">
                      Remaining
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[9.5px] font-bold tracking-[0.12em] text-[#8FA2B8] uppercase">
                      Elapsed
                    </p>
                    <p className="font-display text-[18px] font-bold text-[#10243E] tabular-nums mt-0.5">
                      {formatDurationMs(elapsedMs)}
                    </p>
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-[#D7E4F3] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isEscalated ? 'bg-[#D92D4B]' : 'bg-[#1D4E89]'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <span
                  className={`inline-block px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase ${
                    isEscalated
                      ? 'bg-[#FEECEF] text-[#D92D4B]'
                      : 'bg-[#EDF4FC] text-[#2E62A6]'
                  }`}
                >
                  {isEscalated ? 'Escalated' : 'Not Escalated'}
                </span>
                <p className="text-[11.5px] text-[#7B8FA6]">
                  Escalates when first-response SLA is breached.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Duty Officer Actions Bar */}
        <footer className="bg-white rounded-2xl border border-[#E6EDF5] px-5 py-3.5 shadow-[0_1px_2px_rgba(16,36,62,0.03)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-bold text-[#10243E]">{incident.token}</p>
            <p className="text-[11px] text-[#8FA2B8]">Duty officer actions</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => escalateIncident(incident.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE6F2] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-[12.5px] font-semibold text-[#10243E] hover:text-[#D92D4B] transition cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              Escalate Incident
            </button>

            <button
              onClick={() => setNoteModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE6F2] bg-white hover:bg-[#F8FBFF] text-[12.5px] font-semibold text-[#10243E] transition cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              Add Internal Note
            </button>

            <button
              onClick={handleDispatch}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#13294B] hover:bg-[#1C3B6B] text-white text-[12.5px] font-bold shadow-sm transition cursor-pointer"
            >
              <span>{isDispatched ? 'Re-Dispatch Technician' : 'Dispatch Technician'}</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </footer>
      </main>

      {/* Internal Note Modal */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0D1E36]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveNote}
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl border border-[#E6EDF5] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#10243E]">
                Add Internal Note
              </h3>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add shift note or instructions for the technician..."
              className="w-full rounded-xl border border-[#DCE6F2] bg-[#F7FAFD] px-3.5 py-2.5 text-[13px] text-[#10243E] focus:outline-none focus:bg-white focus:border-[#2563EB]"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#13294B] text-white text-xs font-bold cursor-pointer"
              >
                Save Note
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};