import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Flag,
  GitMerge,
  LayoutGrid,
  List,
  MapPin,
  QrCode,
  Search,
  Send,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip } from 'recharts';
import { QRCodeSVG } from 'qrcode.react';
import { ResolviaLogo } from '../../components/common/ResolviaLogo';
import {
  PriorityBadge,
  SlaText,
  StatusBadge,
} from '../../components/common/StatusBadges';
import { useIncidents } from '../../context/IncidentContext';
import { CAMPUS_NAME, QR_PRESETS } from '../../data/campusConfig';
import { DEPARTMENT_SLA_STATS, WEEKLY_TREND_DATA } from '../../data/mockData';
import type { BuildingId, Incident, OfficerTab } from '../../types/incident';
import { getSlaInfo } from '../../utils/sla';

type QueueFilter = 'All' | 'Active' | 'Critical' | 'Assigned' | 'Resolved';

const BUILDING_TILES: Array<{ id: BuildingId; label: string }> = [
  { id: 'Library', label: 'LIBRARY' },
  { id: 'Academic Block', label: 'ACADEMIC' },
  { id: 'Science Block', label: 'SCIENCE' },
  { id: 'Residence Hall', label: 'RESIDENCE' },
  { id: 'Student Center', label: 'STUDENT CTR' },
  { id: 'Sports Complex', label: 'SPORTS' },
];

export const CommandCenterPage: React.FC = () => {
  const {
    incidents,
    technicians,
    officerTab,
    setOfficerTab,
    setSelectedIncidentId,
    liveNotification,
    now,
    dispatchTechnician,
    setActiveRole,
  } = useIncidents();

  const [searchQuery, setSearchQuery] = useState('');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('All');
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingId>('Academic Block');
  const [viewingIncident, setViewingIncident] = useState<Incident | null>(null);
  const [dispatchTarget, setDispatchTarget] = useState<Incident | null>(null);
  const [chosenTechId, setChosenTechId] = useState<string>(technicians[0]?.id ?? '');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrBaseUrl, setQrBaseUrl] = useState(window.location.origin);
  const [copiedQrCode, setCopiedQrCode] = useState<string | null>(null);

  // KPI metrics driven by live shared state
  const metrics = useMemo(() => {
    const active = incidents.filter(
      (i) => i.status !== 'RESOLVED' && i.status !== 'VERIFIED',
    );
    const resolved = incidents.filter(
      (i) => i.status === 'RESOLVED' || i.status === 'VERIFIED',
    );
    const overdue = active.filter(
      (i) => i.status === 'ESCALATED' || now > i.slaDeadline,
    );
    const totalAffected = incidents.reduce((sum, i) => sum + i.affectedCount, 0);

    return {
      activeCount: active.length,
      studentsAffected: totalAffected,
      resolvedCount: 37 + resolved.length, // matches campus daily baseline + live resolutions
      overdueCount: overdue.length,
    };
  }, [incidents, now]);

  // Highest-impact active surge incident for the deep navy hero banner
  const heroIncident = useMemo(() => {
    const active = incidents.filter(
      (i) => i.status !== 'RESOLVED' && i.status !== 'VERIFIED',
    );
    if (active.length === 0) return incidents[0];
    return [...active].sort((a, b) => {
      if (a.priority === 'CRITICAL' && b.priority !== 'CRITICAL') return -1;
      if (b.priority === 'CRITICAL' && a.priority !== 'CRITICAL') return 1;
      return b.reportsMerged - a.reportsMerged;
    })[0];
  }, [incidents]);

  // Building impact counts for heatmap
  const buildingCounts = useMemo(() => {
    const map: Record<string, number> = {};
    incidents.forEach((inc) => {
      if (inc.status !== 'RESOLVED' && inc.status !== 'VERIFIED') {
        map[inc.building] = (map[inc.building] ?? 0) + inc.affectedCount;
      }
    });
    return map;
  }, [incidents]);

  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (officerTab === 'escalated') {
        const isOverdue = inc.status === 'ESCALATED' || now > inc.slaDeadline;
        if (!isOverdue || inc.status === 'RESOLVED' || inc.status === 'VERIFIED') {
          return false;
        }
      }

      if (queueFilter === 'Active') {
        if (inc.status === 'RESOLVED' || inc.status === 'VERIFIED') return false;
      } else if (queueFilter === 'Critical') {
        if (inc.priority !== 'CRITICAL') return false;
      } else if (queueFilter === 'Assigned') {
        if (
          inc.status !== 'ASSIGNED' &&
          inc.status !== 'DISPATCHED' &&
          inc.status !== 'ON_THE_WAY' &&
          inc.status !== 'IN_PROGRESS'
        ) {
          return false;
        }
      } else if (queueFilter === 'Resolved') {
        if (inc.status !== 'RESOLVED' && inc.status !== 'VERIFIED') return false;
      }

      if (!q) return true;
      return (
        inc.title.toLowerCase().includes(q) ||
        inc.location.toLowerCase().includes(q) ||
        inc.room.toLowerCase().includes(q) ||
        inc.department.toLowerCase().includes(q) ||
        inc.token.toLowerCase().includes(q)
      );
    });
  }, [incidents, queueFilter, searchQuery, officerTab, now]);

  const heroSla = heroIncident
    ? getSlaInfo(heroIncident.slaDeadline, heroIncident.status, now)
    : null;

  const openDispatchModal = (inc: Incident) => {
    setDispatchTarget(inc);
    const match = technicians.find((t) => t.department === inc.department);
    setChosenTechId(match?.id ?? technicians[0]?.id ?? '');
  };

  const confirmDispatch = () => {
    if (!dispatchTarget || !chosenTechId) return;
    dispatchTechnician(dispatchTarget.id, chosenTechId);
    setDispatchTarget(null);
  };

  const getQrLink = (preset: (typeof QR_PRESETS)[number]) => {
    const baseUrl = qrBaseUrl.trim().replace(/\/+$/, '');
    const params = new URLSearchParams({
      role: 'student',
      building: preset.building,
      room: preset.room,
      qr: '1',
    });
    return `${baseUrl}/?${params.toString()}`;
  };

  const copyQrLink = async (preset: (typeof QR_PRESETS)[number]) => {
    const link = getQrLink(preset);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(link);
      } else {
        const input = document.createElement('textarea');
        input.value = link;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand('copy');
        input.remove();
        if (!copied) throw new Error('Clipboard copy was rejected by the browser.');
      }
      setCopiedQrCode(preset.code);
      window.setTimeout(() => setCopiedQrCode(null), 2000);
    } catch (error) {
      console.error('Unable to copy the QR link.', error);
    }
  };

  const navItems: Array<{
    id: OfficerTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'incidents', label: 'Incidents', icon: <List className="w-4 h-4" /> },
    {
      id: 'escalated',
      label: 'Escalated',
      icon: <Flag className="w-4 h-4" />,
      badge: metrics.overdueCount,
    },
    { id: 'settings', label: 'Settings', icon: <SlidersHorizontal className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-[calc(100vh-36px)] flex bg-[#F4F7FB]">
      {/* Left Sidebar */}
      <aside className="hidden lg:flex w-[220px] shrink-0 bg-white border-r border-[#E6EDF5] flex-col justify-between">
        <div>
          <div className="h-16 px-5 flex items-center border-b border-[#EEF3F8]">
            <ResolviaLogo />
          </div>

          <div className="px-4 pt-6">
            <p className="px-2.5 text-[10px] font-bold tracking-[0.12em] text-[#8FA2B8] uppercase mb-2.5">
              Campus Operations
            </p>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const isActive = officerTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setOfficerTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] font-medium transition relative cursor-pointer ${
                      isActive
                        ? 'bg-[#EDF4FC] text-[#10243E] font-semibold'
                        : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#10243E]'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[#13294B]" />
                    )}
                    <span className="flex items-center gap-2.5">
                      <span className={isActive ? 'text-[#13294B]' : 'text-[#8FA2B8]'}>
                        {item.icon}
                      </span>
                      {item.label}
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FEECEF] text-[#D92D4B]">
                        {String(item.badge).padStart(2, '0')}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="p-5 border-t border-[#EEF3F8]">
          <div className="flex items-center gap-2.5 text-[11px] leading-tight">
            <div className="w-6 h-6 rounded-full border border-[#D8E2EE] flex items-center justify-center text-[#5A7391]">
              <Activity className="w-3 h-3" />
            </div>
            <div>
              <p className="font-semibold text-[#10243E]">Report Smarter.</p>
              <p className="text-[#7B8FA6]">Resolve Faster.</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-[#E6EDF5] px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="lg:hidden">
              <ResolviaLogo compact />
            </div>
            <div className="flex items-center gap-2.5">
              <Building2 className="w-4 h-4 text-[#64748B]" />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-semibold text-[#10243E]">
                    {CAMPUS_NAME}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
                </div>
                <p className="text-[9px] font-bold tracking-[0.12em] text-[#8FA2B8] uppercase">
                  Main Campus
                </p>
              </div>
            </div>
          </div>

          {/* Search Input */}
          <div className="hidden md:flex items-center flex-1 max-w-md bg-[#F4F7FB] border border-[#E5ECF4] rounded-lg px-3 py-1.5 gap-2 focus-within:border-[#3B82F6] focus-within:bg-white transition">
            <Search className="w-4 h-4 text-[#94A3B8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search incidents, rooms, people"
              className="w-full bg-transparent text-[13px] text-[#10243E] placeholder:text-[#94A3B8] focus:outline-none"
            />
            <kbd className="text-[10px] font-semibold text-[#8FA2B8] bg-white border border-[#E2E8F0] rounded px-1.5 py-0.5">
              ⌘K
            </kbd>
          </div>

          {/* Right Status + Profile */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE6F2] text-[10px] font-bold text-[#355378] hover:bg-[#F4F7FB] cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              Room QR Codes
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#D1FAE5] text-[10px] font-bold tracking-wider text-[#059669]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
              SYSTEM ONLINE
            </span>
            <button
              onClick={() => setOfficerTab('escalated')}
              className="w-8 h-8 rounded-lg border border-[#E6EDF5] flex items-center justify-center text-[#64748B] hover:bg-[#F8FAFC] relative cursor-pointer"
              title="View escalated incidents"
            >
              <Bell className="w-4 h-4" />
              {metrics.overdueCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-[#D92D4B] absolute top-1.5 right-1.5" />
              )}
            </button>
            <div className="flex items-center gap-2.5 pl-1">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#1E3A5F] to-[#3B82F6] text-white text-xs font-bold flex items-center justify-center">
                AS
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-[12px] font-semibold text-[#10243E]">Aditi Sharma</p>
                <p className="text-[10px] text-[#7B8FA6]">Campus admin</p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] hidden sm:block" />
            </div>
          </div>
        </header>

        {/* Dashboard Body */}
        <main className="p-6 max-w-[1280px] w-full mx-auto space-y-5">
          {/* Page Title Row */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#4E749E] uppercase mb-1">
                01 / Operations Overview
              </p>
              <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#10243E] tracking-tight leading-none">
                Campus Command Center
              </h1>
              <p className="text-[13px] text-[#64748B] mt-1.5">
                Every campus issue, connected to one intelligent response system.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E6EDF5] text-[10px] font-bold tracking-wider text-[#059669] shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
              LIVE
            </span>
          </div>

          {/* 4 KPI Stat Cards */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-[#E6EDF5] p-4 flex items-center justify-between shadow-[0_1px_2px_rgba(16,36,62,0.03)]">
              <div>
                <p className="font-display text-[26px] font-extrabold text-[#10243E] leading-tight">
                  {metrics.activeCount}
                </p>
                <p className="text-[12px] text-[#64748B] mt-1">Active Incidents</p>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#EDF4FC] text-[#3563A9] flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white rounded-xl border border-[#E6EDF5] p-4 flex items-center justify-between shadow-[0_1px_2px_rgba(16,36,62,0.03)]">
              <div>
                <p className="font-display text-[26px] font-extrabold text-[#10243E] leading-tight">
                  {metrics.studentsAffected}
                </p>
                <p className="text-[12px] text-[#64748B] mt-1">Students Affected</p>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#EDF4FC] text-[#3563A9] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white rounded-xl border border-[#E6EDF5] p-4 flex items-center justify-between shadow-[0_1px_2px_rgba(16,36,62,0.03)]">
              <div>
                <p className="font-display text-[26px] font-extrabold text-[#10243E] leading-tight">
                  {metrics.resolvedCount}
                </p>
                <p className="text-[12px] text-[#64748B] mt-1">Resolved Today</p>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#E8F8F0] text-[#15803D] flex items-center justify-center">
                <Check className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white rounded-xl border border-[#E6EDF5] p-4 flex items-center justify-between shadow-[0_1px_2px_rgba(16,36,62,0.03)]">
              <div>
                <p className="font-display text-[26px] font-extrabold text-[#10243E] leading-tight">
                  {String(metrics.overdueCount).padStart(2, '0')}
                </p>
                <p className="text-[12px] text-[#64748B] mt-1">Overdue</p>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#FEECEF] text-[#D92D4B] flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
          </section>

          {/* Hero Surge Banner Card */}
          {heroIncident && (
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0E223D] via-[#132E52] to-[#124675] text-white p-6 shadow-md">
              {/* Abstract Glowing Correlation Engine Graphic (Right Side) */}
              <div className="pointer-events-none absolute inset-y-0 right-0 w-1/2 hidden md:block">
                <svg
                  viewBox="0 0 500 280"
                  className="w-full h-full object-cover opacity-90"
                  fill="none"
                >
                  <defs>
                    <radialGradient id="surgeGlow" cx="65%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.45" />
                      <stop offset="60%" stopColor="#0EA5E9" stopOpacity="0.12" />
                      <stop offset="100%" stopColor="#0E223D" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.95" />
                      <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.7" />
                      <stop offset="100%" stopColor="#0284C7" stopOpacity="0.2" />
                    </linearGradient>
                  </defs>
                  <rect width="500" height="280" fill="url(#surgeGlow)" />
                  {/* Converging stream lines */}
                  <path
                    d="M0 90 C 120 110, 180 135, 290 140"
                    stroke="#7DD3FC"
                    strokeOpacity="0.35"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                  <path
                    d="M0 140 C 120 140, 200 140, 290 140"
                    stroke="#BAE6FD"
                    strokeOpacity="0.55"
                    strokeWidth="2"
                  />
                  <path
                    d="M0 190 C 120 170, 180 145, 290 140"
                    stroke="#38BDF8"
                    strokeOpacity="0.35"
                    strokeWidth="1.5"
                    strokeDasharray="3 5"
                  />
                  {/* Interlocking glass rings */}
                  <ellipse
                    cx="355"
                    cy="130"
                    rx="115"
                    ry="62"
                    transform="rotate(-22 355 130)"
                    stroke="url(#ringGrad)"
                    strokeWidth="16"
                    strokeOpacity="0.55"
                  />
                  <ellipse
                    cx="365"
                    cy="145"
                    rx="105"
                    ry="56"
                    transform="rotate(24 365 145)"
                    stroke="url(#ringGrad)"
                    strokeWidth="12"
                    strokeOpacity="0.75"
                  />
                  <ellipse
                    cx="350"
                    cy="138"
                    rx="72"
                    ry="72"
                    stroke="#E0F2FE"
                    strokeWidth="2"
                    strokeOpacity="0.5"
                  />
                </svg>
                <span className="absolute top-4 right-5 text-[9px] font-bold tracking-[0.18em] text-sky-200/50 uppercase">
                  Correlation Engine
                </span>
              </div>

              <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-4 max-w-xl">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold tracking-[0.12em] text-sky-200 uppercase">
                    <Activity className="w-3 h-3 text-sky-300" />
                    Campus Surge Detected
                  </span>

                  <div>
                    <h2 className="font-display text-[24px] sm:text-[28px] font-extrabold tracking-tight leading-tight">
                      {heroIncident.title}
                    </h2>
                    <p className="flex items-center gap-1.5 text-[13px] text-sky-100/80 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-sky-300" />
                      {heroIncident.building} — {heroIncident.room}
                    </p>
                  </div>

                  {/* Merged & Affected Counters */}
                  <div className="flex items-center gap-7 pt-1">
                    <div>
                      <p className="font-display text-[32px] font-extrabold leading-none">
                        {heroIncident.reportsMerged}
                      </p>
                      <p className="text-[9px] font-bold tracking-[0.12em] text-sky-200/70 uppercase mt-1.5">
                        Reports Merged
                      </p>
                    </div>
                    <div className="h-9 w-px bg-white/15" />
                    <div>
                      <p className="font-display text-[32px] font-extrabold leading-none">
                        {heroIncident.affectedCount}
                      </p>
                      <p className="text-[9px] font-bold tracking-[0.12em] text-sky-200/70 uppercase mt-1.5">
                        Students Affected
                      </p>
                    </div>
                  </div>

                  {/* Priority / Dept / SLA Row */}
                  <div className="flex flex-wrap items-center gap-3 text-[12px] text-sky-100/90">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FFE4E8] text-[#C81E3D] text-[10px] font-extrabold tracking-wider uppercase">
                      {heroIncident.priority}
                    </span>
                    <span className="font-medium">{heroIncident.department}</span>
                    {heroSla && (
                      <span className="inline-flex items-center gap-1 text-sky-200 tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        SLA {heroSla.label}
                      </span>
                    )}
                    {heroIncident.assignedTechnicianName && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 text-[11px] font-semibold">
                        Dispatched: {heroIncident.assignedTechnicianName}
                      </span>
                    )}
                  </div>

                  {/* CTA Buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      onClick={() => setSelectedIncidentId(heroIncident.id)}
                      className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[12px] font-semibold text-white transition cursor-pointer"
                    >
                      View Incident
                    </button>
                    <button
                      onClick={() => setSelectedIncidentId(heroIncident.id)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-sky-50 text-[#10243E] text-[12px] font-bold shadow-sm transition cursor-pointer"
                    >
                      Dispatch Technician
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Bottom-Right Correlation Summary Pill */}
                <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#0B1C34]/75 backdrop-blur-md border border-white/15 text-[11px] font-bold tracking-wider uppercase self-start md:self-end">
                  <span className="inline-flex items-center gap-1.5 text-sky-200">
                    <GitMerge className="w-3.5 h-3.5 text-sky-300" />
                    {heroIncident.reportsMerged} Individual Reports
                  </span>
                  <span className="text-sky-400">→</span>
                  <span className="text-white">1 Master Incident</span>
                </div>
              </div>
            </section>
          )}

          {/* Bottom Grid: Incident Queue (Left) + Campus Intelligence (Right) */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Incident Queue Table Card */}
            <div className="xl:col-span-8 bg-white rounded-2xl border border-[#E6EDF5] p-5 shadow-[0_1px_2px_rgba(16,36,62,0.03)]">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-display text-[17px] font-bold text-[#10243E]">
                    {officerTab === 'escalated' ? 'Escalated Queue' : 'Incident Queue'}
                  </h3>
                  <p className="text-[12px] text-[#7B8FA6]">
                    Prioritize and coordinate active campus work.
                  </p>
                </div>
                <span className="text-[10px] font-bold tracking-[0.1em] text-[#8FA2B8] uppercase mt-1">
                  {filteredQueue.length} of {incidents.length} Incidents
                </span>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 mb-4">
                {(['All', 'Active', 'Critical', 'Assigned', 'Resolved'] as QueueFilter[]).map(
                  (tab) => {
                    const active = queueFilter === tab;
                    return (
                      <button
                        key={tab}
                        onClick={() => setQueueFilter(tab)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                          active
                            ? 'bg-[#13294B] text-white'
                            : 'bg-[#F1F5FA] text-[#5B708B] hover:bg-[#E5EEF9]'
                        }`}
                      >
                        {tab}
                      </button>
                    );
                  },
                )}
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EEF3F8] text-[10px] font-bold tracking-[0.08em] text-[#8FA2B8] uppercase">
                      <th className="py-2.5 pr-3">Incident</th>
                      <th className="py-2.5 px-2">Location</th>
                      <th className="py-2.5 px-2">People</th>
                      <th className="py-2.5 px-2">Priority</th>
                      <th className="py-2.5 px-2">Department</th>
                      <th className="py-2.5 px-2">SLA</th>
                      <th className="py-2.5 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] text-[12.5px]">
                    {filteredQueue.map((inc) => (
                      <tr
                        key={inc.id}
                        onClick={() => setSelectedIncidentId(inc.id)}
                        className="hover:bg-[#F8FBFF] transition cursor-pointer"
                      >
                        <td className="py-3 pr-3 font-semibold text-[#10243E] whitespace-nowrap">
                          {inc.title}
                        </td>
                        <td className="py-3 px-2 text-[#64748B] whitespace-nowrap">
                          {inc.location}
                        </td>
                        <td className="py-3 px-2 font-semibold text-[#10243E] tabular-nums">
                          {inc.affectedCount}
                        </td>
                        <td className="py-3 px-2">
                          <PriorityBadge priority={inc.priority} />
                        </td>
                        <td className="py-3 px-2 text-[#64748B] whitespace-nowrap">
                          {inc.department}
                        </td>
                        <td className="py-3 px-2">
                          <SlaText
                            slaDeadline={inc.slaDeadline}
                            status={inc.status}
                            now={now}
                          />
                        </td>
                        <td className="py-3 pl-2 text-right">
                          <StatusBadge status={inc.status} />
                        </td>
                      </tr>
                    ))}
                    {filteredQueue.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-8 text-center text-xs text-[#8FA2B8]"
                        >
                          No incidents match this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Campus Intelligence Right Panel */}
            <div className="xl:col-span-4 bg-white rounded-2xl border border-[#E6EDF5] p-5 shadow-[0_1px_2px_rgba(16,36,62,0.03)] space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[17px] font-bold text-[#10243E]">
                  Campus Intelligence
                </h3>
                <span className="text-[10px] font-bold tracking-[0.12em] text-[#4E749E] uppercase">
                  Today
                </span>
              </div>

              {/* Building Heatmap Grid */}
              <div className="bg-[#F6F9FD] border border-[#E9F0F8] rounded-xl p-3">
                <div className="grid grid-cols-3 gap-2">
                  {BUILDING_TILES.map((b) => {
                    const isSelected = selectedBuilding === b.id;
                    const count = buildingCounts[b.id] ?? 0;
                    return (
                      <button
                        key={b.id}
                        onClick={() => setSelectedBuilding(b.id)}
                        className={`relative rounded-lg px-2 py-3 text-[9.5px] font-bold tracking-wider uppercase transition text-left cursor-pointer ${
                          isSelected
                            ? 'bg-[#365B88] text-white shadow-sm'
                            : 'bg-[#DCE8F6] text-[#355378] hover:bg-[#CDE0F5]'
                        }`}
                      >
                        {b.label}
                        {count > 0 && (
                          <span
                            className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
                              isSelected ? 'bg-white' : 'bg-[#3563A9]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between text-[12px] border-b border-[#EEF3F8] pb-3.5">
                <span className="font-bold text-[#10243E]">{selectedBuilding}</span>
                <span className="text-[#7B8FA6]">
                  {buildingCounts[selectedBuilding]
                    ? `${buildingCounts[selectedBuilding]} affected`
                    : 'Most affected building'}
                </span>
              </div>

              {/* Department Response SLA Bars */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-[#10243E]">Department response</span>
                  <span className="text-[10px] font-bold tracking-wider text-[#8FA2B8] uppercase">
                    SLA Met
                  </span>
                </div>
                {DEPARTMENT_SLA_STATS.map((dept) => (
                  <div key={dept.name} className="space-y-1">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="text-[#475569]">{dept.name}</span>
                      <span className="font-bold text-[#10243E] tabular-nums">
                        {dept.rate}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#E8F0F9] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#6899CC]"
                        style={{ width: `${dept.rate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* 7-Day Complaint Trend Sparkline */}
              <div className="flex items-end justify-between gap-3 pt-1">
                <div>
                  <p className="text-[12px] font-semibold text-[#10243E]">Complaint trend</p>
                  <p className="text-[11px] text-[#8FA2B8]">Last 7 days</p>
                </div>
                <div className="w-36 h-12">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={WEEKLY_TREND_DATA}>
                      <defs>
                        <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.22} />
                          <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <Tooltip
                        contentStyle={{
                          fontSize: '11px',
                          borderRadius: '8px',
                          border: '1px solid #E2E8F0',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="reports"
                        stroke="#4C82BA"
                        strokeWidth={2}
                        fill="url(#trendFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>

      {liveNotification && (
        <div className="fixed top-4 right-4 z-[60] max-w-sm rounded-xl border border-emerald-200 bg-white px-4 py-3 shadow-xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Live Report Received
          </p>
          <p className="mt-1 text-sm font-semibold text-[#10243E]">
            {liveNotification.incident.room} ({liveNotification.incident.affectedCount}{' '}
            students affected)
          </p>
        </div>
      )}

      {/* Room QR Codes Modal */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0D1E36]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-xl border border-[#E6EDF5] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#10243E]">
                  Room QR Codes
                </h3>
                <p className="text-xs text-[#64748B] mt-1">
                  Scan a room code to open the student reporting portal.
                </p>
              </div>
              <button
                onClick={() => setQrModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
                aria-label="Close room QR codes"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#10243E]">
                Base URL for QR Codes
              </span>
              <input
                value={qrBaseUrl}
                onChange={(event) => setQrBaseUrl(event.target.value)}
                placeholder="http://192.168.x.x:5173"
                className="w-full rounded-lg border border-[#DCE6F2] px-3 py-2 text-sm text-[#10243E] focus:outline-none focus:border-[#3B82F6]"
              />
              <span className="block text-[11px] text-[#64748B]">
                For another device, use your LAN IP (e.g. http://192.168.x.x:5173)
                or your VS Code Port Forward URL.
              </span>
            </label>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {QR_PRESETS.map((preset) => (
                <article
                  key={preset.code}
                  className="flex flex-col items-center gap-3 rounded-xl border border-[#E6EDF5] bg-[#F8FAFC] p-4 text-center"
                >
                  <h4 className="min-h-9 text-xs font-bold text-[#10243E]">
                    {preset.label}
                  </h4>
                  <div className="rounded-lg bg-white p-2">
                    <QRCodeSVG value={getQrLink(preset)} size={148} level="M" />
                  </div>
                  <button
                    onClick={() => void copyQrLink(preset)}
                    className="w-full rounded-lg bg-[#13294B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1B3A69] cursor-pointer"
                  >
                    {copiedQrCode === preset.code ? 'Copied' : 'Copy Link'}
                  </button>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Incident Details Modal */}
      {viewingIncident && (
        <div className="fixed inset-0 z-50 bg-[#0D1E36]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-[#E6EDF5] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold tracking-wider text-[#4E749E] uppercase">
                  {viewingIncident.token} · {viewingIncident.department}
                </p>
                <h3 className="font-display text-xl font-bold text-[#10243E] mt-0.5">
                  {viewingIncident.title}
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {viewingIncident.building} — {viewingIncident.room}
                </p>
              </div>
              <button
                onClick={() => setViewingIncident(null)}
                className="p-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge priority={viewingIncident.priority} />
              <StatusBadge status={viewingIncident.status} />
              <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3E6] text-[#B45309] text-[11px] font-semibold">
                🔥 {viewingIncident.affectedCount} Students Affected
              </span>
            </div>

            <div className="bg-[#F4F7FB] rounded-xl p-3.5 text-xs text-[#334155] space-y-1.5">
              <p className="font-semibold text-[#10243E]">Priority Rationale</p>
              <p>{viewingIncident.priorityReason}</p>
              <p className="font-semibold text-[#10243E] pt-1">Description</p>
              <p>{viewingIncident.description}</p>
            </div>

            {viewingIncident.beforePhoto && (
              <div>
                <p className="text-[11px] font-semibold text-[#64748B] mb-1">
                  Attached Student Photo
                </p>
                <img
                  src={viewingIncident.beforePhoto}
                  alt="Incident evidence"
                  className="w-full h-40 object-cover rounded-xl border border-[#E2E8F0]"
                />
              </div>
            )}

            {viewingIncident.techMagicToken && (
              <div className="bg-[#EDF4FC] border border-[#CFE0F5] rounded-xl p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-[#10243E]">
                    Technician: {viewingIncident.assignedTechnicianName}
                  </p>
                  <p className="text-[#4E749E] font-mono text-[11px]">
                    Magic Link Token: {viewingIncident.techMagicToken}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setViewingIncident(null);
                    setSelectedIncidentId(viewingIncident.id);
                    setActiveRole('TECHNICIAN');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#13294B] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Open Tech View
                </button>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setViewingIncident(null)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const target = viewingIncident;
                  setViewingIncident(null);
                  openDispatchModal(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#13294B] text-white text-xs font-semibold hover:bg-[#1B3A69] cursor-pointer"
              >
                Dispatch Technician
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Dispatch Technician Modal */}
      {dispatchTarget && (
        <div className="fixed inset-0 z-50 bg-[#0D1E36]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-[#E6EDF5] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#10243E]">
                Dispatch Technician
              </h3>
              <button
                onClick={() => setDispatchTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#64748B]">
              Assigning field technician for{' '}
              <strong className="text-[#10243E]">{dispatchTarget.title}</strong> (
              {dispatchTarget.room}). A technician magic link token will be generated
              automatically.
            </p>
            <div className="space-y-2">
              {technicians.map((tech) => (
                <label
                  key={tech.id}
                  className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                    chosenTechId === tech.id
                      ? 'border-[#13294B] bg-[#EDF4FC]'
                      : 'border-[#E6EDF5] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="tech"
                      checked={chosenTechId === tech.id}
                      onChange={() => setChosenTechId(tech.id)}
                      className="accent-[#13294B]"
                    />
                    <div>
                      <p className="text-xs font-bold text-[#10243E]">{tech.name}</p>
                      <p className="text-[11px] text-[#64748B]">{tech.department}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F8F0] text-[#15803D]">
                    Available
                  </span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDispatchTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmDispatch}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#13294B] text-white text-xs font-semibold hover:bg-[#1C3B6B] cursor-pointer"
              >
                Confirm Dispatch
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};