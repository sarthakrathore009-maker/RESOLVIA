import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  ImagePlus,
  MapPin,
  Wrench,
  X,
} from 'lucide-react';
import { ResolviaLogo } from '../../components/common/ResolviaLogo';
import { IncidentPhotoPreview } from '../../components/incidents/IncidentPhotoPreview';
import { useIncidents } from '../../context/IncidentContext';
import type { IncidentStatus } from '../../types/incident';
import { compressImageToDataUrl } from '../../utils/image';
import { getSlaInfo } from '../../utils/sla';

const PROGRESS_STEPS: Array<{ key: string; label: string }> = [
  { key: 'ASSIGNED', label: 'ASSIGNED' },
  { key: 'ACCEPTED', label: 'ACCEPTED' },
  { key: 'ON_THE_WAY', label: 'ON THE WAY' },
  { key: 'IN_PROGRESS', label: 'IN PROGRESS' },
  { key: 'RESOLVED', label: 'RESOLVED' },
];

function getStepIndex(status: IncidentStatus): number {
  switch (status) {
    case 'REPORTED':
    case 'ASSIGNED':
    case 'DISPATCHED':
    case 'ESCALATED':
    case 'REOPENED':
      return 0;
    case 'ACCEPTED':
      return 1;
    case 'ON_THE_WAY':
      return 2;
    case 'IN_PROGRESS':
      return 3;
    case 'RESOLVED':
    case 'VERIFIED':
      return 4;
  }
}

export const TechnicianPortalPage: React.FC = () => {
  const {
    incidents,
    now,
    selectedIncidentId,
    updateIncidentStatus,
    resolveIncident,
    setActiveRole,
  } = useIncidents();

  // Prioritize assigned/dispatched/active jobs; fallback to top active incident for easy demo
  const techJobs = useMemo(() => {
    const activeAssigned = incidents.filter(
      (i) =>
        i.assignedTechnicianId ||
        i.status === 'DISPATCHED' ||
        i.status === 'ASSIGNED' ||
        i.status === 'ACCEPTED' ||
        i.status === 'ON_THE_WAY' ||
        i.status === 'IN_PROGRESS',
    );
    if (activeAssigned.length > 0) return activeAssigned;
    return incidents.slice(0, 3);
  }, [incidents]);

  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [afterPhoto, setAfterPhoto] = useState<string | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);

  const job = useMemo(
    () =>
      incidents.find((i) => i.id === activeJobId) ??
      incidents.find((i) => i.id === selectedIncidentId) ??
      incidents.find((i) => i.id === 'inc-lab3-wifi') ??
      techJobs[0] ??
      incidents[0],
    [incidents, activeJobId, selectedIncidentId, techJobs],
  );

  if (!job) return null;

  const stepIndex = getStepIndex(job.status);
  const slaInfo = getSlaInfo(job.slaDeadline, job.status, now);
  const techName = job.assignedTechnicianName ?? 'Rahul Verma';
  const techInitials = techName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2);

  const statusTextMap: Record<number, string> = {
    0: 'ASSIGNED',
    1: 'ACCEPTED',
    2: 'ON THE WAY',
    3: 'IN PROGRESS',
    4: 'RESOLVED',
  };

  const helperHintMap: Record<number, string> = {
    0: 'Accept the assignment to begin.',
    1: 'Tap "On My Way" once you head to the location.',
    2: 'Tap "Start Repair" when you reach the room.',
    3: 'Upload proof and mark resolved once fixed.',
    4: 'Incident resolved! Live status synced to Admin & Student.',
  };

  const handleAfterPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setAfterPhoto(compressed);
    } catch {
      // Ignore error
    }
  };

  const handleConfirmResolve = (e: React.FormEvent) => {
    e.preventDefault();
    resolveIncident(
      job.id,
      resolutionNotes.trim() ||
        'Reset campus access point and verified portal connectivity on all lab systems.',
      afterPhoto,
    );
    setResolveOpen(false);
    setResolutionNotes('');
    setAfterPhoto(undefined);
  };

  const assignedTimeLabel = new Date(job.assignedAt ?? job.updatedAt).toLocaleTimeString(
    [],
    { hour: '2-digit', minute: '2-digit' },
  );

  return (
    <div className="min-h-[calc(100vh-36px)] bg-[#F1F5FA] py-5 px-3 flex justify-center items-start">
      <div className="w-full max-w-[430px] bg-[#F7FAFE] rounded-[28px] border border-[#E3ECF6] shadow-[0_12px_36px_rgba(16,36,62,0.08)] overflow-hidden">
        {/* Top Technician Header */}
        <header className="bg-white px-5 py-4 border-b border-[#EDF2F8] flex items-center justify-between gap-3">
          <ResolviaLogo />

          <div className="flex items-center gap-2.5">
            <div className="text-right leading-tight">
              <p className="text-[13px] font-bold text-[#10243E]">{techName}</p>
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                Available
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#1B3A69] to-[#3B82F6] text-white text-xs font-bold flex items-center justify-center ring-2 ring-[#E8F1FD]">
              {techInitials}
            </div>
          </div>
        </header>

        {/* Optional compact job switcher if multiple active jobs exist */}
        {techJobs.length > 1 && (
          <div className="px-4 pt-3 flex items-center gap-1.5 overflow-x-auto">
            {techJobs.slice(0, 4).map((item) => {
              const selected = item.id === job.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveJobId(item.id)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap transition cursor-pointer ${
                    selected
                      ? 'bg-[#13294B] text-white'
                      : 'bg-white border border-[#DCE6F2] text-[#526B8A]'
                  }`}
                >
                  {item.room} · {item.token}
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="p-4 space-y-3.5">
          {/* Active Assignment Hero Card */}
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#ECF4FE] via-[#DFEEFC] to-[#C8E0FA] p-4 border border-[#D7E7FA] space-y-3">
            {/* Decorative translucent glass ribbon */}
            <svg
              viewBox="0 0 180 140"
              className="pointer-events-none absolute -right-4 top-0 h-full w-40 opacity-85"
              fill="none"
            >
              <defs>
                <linearGradient id="techRibbon" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#93C5FD" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <path
                d="M40 70 C 40 25, 110 25, 125 70 C 140 115, 195 115, 195 70 C 195 25, 140 25, 125 70 C 110 115, 40 115, 40 70 Z"
                stroke="url(#techRibbon)"
                strokeWidth="18"
              />
            </svg>

            <div className="relative z-10 space-y-1.5">
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#3563A9] uppercase">
                Field Operations / {job.department}
              </p>
              <h1 className="font-display text-[23px] font-extrabold text-[#10243E] leading-tight">
                Your Active Assignment
              </h1>
              <p className="text-[16px] font-bold text-[#10243E] pt-0.5">{job.title}</p>

              <div className="flex items-center justify-between pt-1">
                <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#355378]">
                  <MapPin className="w-3.5 h-3.5 text-[#2563EB]" />
                  {job.room}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#FFE4E8] text-[#C81E3D] text-[10.5px] font-extrabold tracking-wider uppercase">
                  {job.priority}
                </span>
              </div>
            </div>

            {/* Inner White Affected + SLA Pill */}
            <div className="relative z-10 bg-white/95 rounded-xl px-4 py-3 flex items-center justify-between shadow-xs border border-white">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-[19px] font-extrabold text-[#10243E]">
                  {job.affectedCount}
                </span>
                <span className="text-[12px] text-[#526B8A] font-medium">
                  Affected students
                </span>
              </div>
              <div className="h-5 w-px bg-[#E2EAF4]" />
              <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#C81E3D] tabular-nums">
                <Clock className="w-4 h-4" />
                <span>
                  {slaInfo.state === 'completed'
                    ? 'Resolved'
                    : `${slaInfo.label} Remaining`}
                </span>
              </div>
            </div>
          </section>

          {/* Work Progress 5-Step Card */}
          <section className="bg-white rounded-2xl border border-[#E2EAF4] p-4 shadow-[0_1px_2px_rgba(16,36,62,0.03)] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-bold text-[#10243E]">
                Work progress
              </h2>
              <span className="text-[10.5px] font-extrabold tracking-wider text-[#2E62A6] uppercase">
                {statusTextMap[stepIndex]}
              </span>
            </div>

            <div className="relative flex items-start justify-between px-1">
              {/* Connecting line behind dots */}
              <div className="absolute left-5 right-5 top-3 h-[2px] bg-[#E2EAF4]">
                <div
                  className="h-full bg-[#1D4E89] transition-all duration-300"
                  style={{ width: `${(stepIndex / 4) * 100}%` }}
                />
              </div>

              {PROGRESS_STEPS.map((step, idx) => {
                const completed = idx <= stepIndex;
                return (
                  <div
                    key={step.key}
                    className="relative z-10 flex flex-col items-center gap-1.5 w-[19%]"
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center transition ${
                        completed
                          ? 'bg-[#1D4E89] text-white shadow-xs'
                          : 'bg-[#DCE6F2] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                    </div>
                    <span
                      className={`text-[8.5px] font-bold tracking-wide text-center leading-tight ${
                        completed ? 'text-[#1D4E89]' : 'text-[#8FA2B8]'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2x2 Action Buttons Grid */}
          <section className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => updateIncidentStatus(job.id, 'ACCEPTED')}
                className={`py-3 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  stepIndex === 0
                    ? 'bg-[#13294B] text-white shadow-sm'
                    : 'bg-white border border-[#DCE6F2] text-[#1D4E89] hover:bg-[#F4F8FD]'
                }`}
              >
                <span>Accept Job</span>
                <Check className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => updateIncidentStatus(job.id, 'ON_THE_WAY')}
                className={`py-3 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  stepIndex === 1
                    ? 'bg-[#13294B] text-white shadow-sm'
                    : 'bg-white border border-[#DCE6F2] text-[#1D4E89] hover:bg-[#F4F8FD]'
                }`}
              >
                <span>On My Way</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => updateIncidentStatus(job.id, 'IN_PROGRESS')}
                className={`py-3 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  stepIndex === 2
                    ? 'bg-[#13294B] text-white shadow-sm'
                    : 'bg-white border border-[#DCE6F2] text-[#1D4E89] hover:bg-[#F4F8FD]'
                }`}
              >
                <span>Start Repair</span>
                <Wrench className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setResolveOpen(true)}
                className={`py-3 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  stepIndex === 3
                    ? 'bg-[#15803D] text-white shadow-sm'
                    : stepIndex === 4
                      ? 'bg-[#E8F8F0] border border-[#BBF7D0] text-[#15803D]'
                      : 'bg-white border border-[#DCE6F2] text-[#1D4E89] hover:bg-[#F4F8FD]'
                }`}
              >
                <span>Mark Resolved</span>
                <Check className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between px-1">
              <p className="text-[11.5px] text-[#5B708B]">{helperHintMap[stepIndex]}</p>
              {stepIndex === 4 && (
                <button
                  onClick={() => setActiveRole('DUTY_OFFICER')}
                  className="text-[11px] font-bold text-[#1D4E89] underline cursor-pointer"
                >
                  Check Dashboard →
                </button>
              )}
            </div>
          </section>

          {/* Resolution Evidence Banner (Shown once resolved) */}
          {job.status === 'RESOLVED' && (
            <div className="rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] p-4 space-y-2">
              <div className="flex items-center gap-2 text-[#15803D]">
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Resolution Logged
                </span>
              </div>
              {job.resolutionNotes && (
                <p className="text-xs text-[#166534]">{job.resolutionNotes}</p>
              )}
              {job.afterPhoto && (
                <img
                  src={job.afterPhoto}
                  alt="After repair proof"
                  className="w-full h-32 object-cover rounded-xl border border-[#BBF7D0]"
                />
              )}
            </div>
          )}

          {/* Incident Details Card */}
          <section className="bg-white rounded-2xl border border-[#E2EAF4] p-4 shadow-[0_1px_2px_rgba(16,36,62,0.03)] space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[16px] font-bold text-[#10243E]">
                Incident details
              </h2>
              <span className="text-[11px] font-bold tracking-wider text-[#2E62A6] font-mono">
                {job.token}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[#EEF3F8]">
              <div>
                <p className="text-[11px] text-[#7B8FA6]">Assigned department</p>
                <p className="text-[13.5px] font-bold text-[#10243E] mt-0.5">
                  {job.department === 'IT Department' ? 'IT Support' : job.department}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#7B8FA6]">Assigned at</p>
                <p className="text-[13.5px] font-bold text-[#10243E] mt-0.5">
                  Today, {assignedTimeLabel}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[10px] font-bold tracking-[0.12em] text-[#4E749E] uppercase">
                Student Complaint
              </p>
              <p className="text-[13px] text-[#10243E] leading-relaxed">
                &ldquo;{job.description}&rdquo;
              </p>
            </div>

            <div className="space-y-1.5">
              <IncidentPhotoPreview
                src={job.beforePhoto}
                room={job.room}
                heightClass="h-44"
              />
              <p className="text-[10px] font-bold tracking-[0.1em] text-[#7B8FA6] uppercase">
                Original Photo / {job.room}
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* Mark Resolved + After-Repair Photo Modal */}
      {resolveOpen && (
        <div className="fixed inset-0 z-50 bg-[#0D1E36]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmResolve}
            className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl border border-[#E6EDF5] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#10243E]">
                Mark Incident Resolved
              </h3>
              <button
                type="button"
                onClick={() => setResolveOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                Resolution notes
              </label>
              <textarea
                rows={3}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Describe what was fixed (e.g. restarted router, verified lab Wi-Fi)..."
                className="w-full rounded-xl border border-[#DCE6F2] bg-[#F7FAFD] px-3 py-2 text-xs text-[#10243E] focus:outline-none focus:bg-white focus:border-[#2563EB]"
              />
            </div>

            <div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#9EC3F2] bg-[#F4F9FF] text-[#1D4E89] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                {afterPhoto ? 'Change After-Repair Photo' : 'Upload After-Repair Photo'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleAfterPhoto}
                className="hidden"
              />
              {afterPhoto && (
                <img
                  src={afterPhoto}
                  alt="After repair preview"
                  className="mt-2 w-full h-28 object-cover rounded-xl border border-[#DCE6F2]"
                />
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResolveOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer"
              >
                Confirm Resolved
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};