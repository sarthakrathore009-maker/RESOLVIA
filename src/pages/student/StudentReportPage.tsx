import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  GitMerge,
  GraduationCap,
  ImagePlus,
  MapPin,
  Mic,
  QrCode,
  Wrench,
  X,
} from 'lucide-react';
import { ResolviaLogo } from '../../components/common/ResolviaLogo';
import { useIncidents } from '../../context/IncidentContext';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_NAME,
  CATEGORIES,
  QR_PRESETS,
} from '../../data/campusConfig';
import { findMatchingActiveIncident } from '../../services/duplicateDetectionService';
import type { BuildingId, Incident, IncidentCategory } from '../../types/incident';
import { compressImageToDataUrl } from '../../utils/image';

export const StudentReportPage: React.FC = () => {
  const {
    incidents,
    setActiveRole,
    prefillLocation,
    qrMode,
    submitReport,
    markAlsoAffected,
    now,
  } = useIncidents();

  const [building, setBuilding] = useState<BuildingId>(
    prefillLocation.building ?? 'Academic Block',
  );
  const [room, setRoom] = useState<string>(
    prefillLocation.room ?? CAMPUS_BUILDINGS['Academic Block'][0],
  );
  const [category, setCategory] = useState<IncidentCategory>(
    prefillLocation.category ?? 'Wi-Fi',
  );
  const [description, setDescription] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(undefined);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [submissionBanner, setSubmissionBanner] = useState<{
    incident: Incident;
    merged: boolean;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (prefillLocation.category) setCategory(prefillLocation.category);
    if (prefillLocation.building) {
      setBuilding(prefillLocation.building);
      const rooms = CAMPUS_BUILDINGS[prefillLocation.building];
      if (prefillLocation.room && rooms.includes(prefillLocation.room)) {
        setRoom(prefillLocation.room);
      } else {
        setRoom(rooms[0]);
      }
    }
  }, [prefillLocation]);

  const availableRooms = CAMPUS_BUILDINGS[building];

  const handleBuildingChange = (nextBuilding: BuildingId) => {
    setBuilding(nextBuilding);
    setRoom(CAMPUS_BUILDINGS[nextBuilding][0]);
  };

  // Live duplicate check against centralized incidents
  const possibleMatch = useMemo(
    () => findMatchingActiveIncident(incidents, building, room, category, now),
    [incidents, building, room, category, now],
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoPreview(compressed);
    } catch {
      // Fallback ignored
    }
  };

  const handleVoiceHinglish = () => {
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setDescription(
        (prev) =>
          prev ||
          `${room} mein ${category} bilkul kaam nahi kar raha hai, class disturb ho rahi hai.`,
      );
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    setIsListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const handleAlsoAffected = () => {
    if (!possibleMatch) return;
    const updated = markAlsoAffected(possibleMatch.id);
    if (updated) {
      setSubmissionBanner({ incident: updated, merged: true });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = submitReport({
      building,
      room,
      category,
      description,
      beforePhoto: photoPreview,
    });
    setSubmissionBanner({ incident: res.incident, merged: res.merged });
    setDescription('');
    setPhotoPreview(undefined);
  };

  return (
    <div className="min-h-[calc(100vh-36px)] bg-[#F1F5FA] py-5 px-3 flex justify-center items-start">
      {/* Mobile-First Unified Portal Container */}
      <div className="w-full max-w-[430px] bg-[#F7FAFE] rounded-[28px] border border-[#E3ECF6] shadow-[0_12px_36px_rgba(16,36,62,0.08)] overflow-hidden">
        {/* Top Brand Header + Student/Technician Switcher */}
        <header className="bg-white px-5 pt-4 pb-4 border-b border-[#EDF2F8] space-y-3.5">
          <div className="flex items-center justify-between">
            <ResolviaLogo />
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#526B8A]">
              <MapPin className="w-3.5 h-3.5 text-[#3B73B9]" />
              {CAMPUS_NAME}
            </span>
          </div>

          {!qrMode && <div className="grid grid-cols-2 p-1 rounded-xl bg-[#EAF1FB]">
            <button
              type="button"
              onClick={() => setActiveRole('STUDENT')}
              className="flex items-center justify-center gap-2 py-2 rounded-lg bg-white text-[#10243E] text-[12px] font-bold tracking-wider shadow-xs cursor-pointer"
            >
              <GraduationCap className="w-4 h-4 text-[#2563EB]" />
              STUDENT
            </button>
            <button
              type="button"
              onClick={() => setActiveRole('TECHNICIAN')}
              className="flex items-center justify-center gap-2 py-2 rounded-lg text-[#4E698A] hover:text-[#10243E] text-[12px] font-bold tracking-wider transition cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5 text-[#3B73B9]" />
              TECHNICIAN
            </button>
          </div>}
        </header>

        {/* Body Content */}
        <div className="p-4 space-y-3.5">
          {/* Submission Confirmation Toast / Card */}
          {submissionBanner && (
            <div className="rounded-2xl bg-[#0F2440] text-white p-4 space-y-2.5 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-[11px] font-bold tracking-wider text-sky-300 uppercase">
                      {submissionBanner.merged
                        ? `🔥 Campus Surge — ${submissionBanner.incident.affectedCount} Students Affected`
                        : 'Incident Logged Successfully'}
                    </p>
                    <p className="text-sm font-bold">{submissionBanner.incident.title}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSubmissionBanner(null)}
                  className="text-sky-200 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between text-xs bg-white/10 rounded-xl px-3 py-2">
                <span>
                  Token:{' '}
                  <strong className="font-mono text-sky-200">
                    {submissionBanner.incident.token}
                  </strong>
                </span>
                <span className="text-emerald-300 font-semibold">
                  {submissionBanner.incident.department}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveRole('DUTY_OFFICER')}
                className="w-full py-2 rounded-lg bg-white text-[#10243E] text-xs font-bold hover:bg-sky-50 transition cursor-pointer"
              >
                View Live on Admin Command Center →
              </button>
            </div>
          )}

          {/* Hero Banner Card */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#ECF4FE] via-[#DFEEFC] to-[#C8E0FA] p-5 border border-[#D7E7FA]">
            {/* Decorative translucent ribbon */}
            <svg
              viewBox="0 0 180 140"
              className="pointer-events-none absolute -right-4 top-0 h-full w-40 opacity-85"
              fill="none"
            >
              <defs>
                <linearGradient id="glassRibbon" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#93C5FD" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <path
                d="M40 70 C 40 25, 110 25, 125 70 C 140 115, 195 115, 195 70 C 195 25, 140 25, 125 70 C 110 115, 40 115, 40 70 Z"
                stroke="url(#glassRibbon)"
                strokeWidth="18"
              />
            </svg>

            <div className="relative z-10 max-w-[240px]">
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#3563A9] uppercase">
                Campus Care / Report
              </p>
              <h1 className="font-display text-[24px] font-extrabold text-[#10243E] leading-[1.15] mt-1.5">
                Something broken on campus?
              </h1>
              <p className="text-[12.5px] text-[#4A6382] mt-2">
                Report it in seconds. We&apos;ll take it from here.
              </p>
            </div>
          </div>

          {/* Scan Room QR Button */}
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="w-full bg-white hover:bg-[#F8FBFF] border border-[#DCE6F2] rounded-xl py-3.5 px-4 flex items-center justify-center gap-2.5 text-[14px] font-bold text-[#1D4E89] shadow-[0_1px_2px_rgba(16,36,62,0.04)] transition cursor-pointer"
          >
            <span>Scan Room QR</span>
            <QrCode className="w-4 h-4 text-[#2563EB]" />
          </button>

          {/* Report Form Card */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="bg-white rounded-2xl border border-[#E2EAF4] p-4 shadow-[0_1px_2px_rgba(16,36,62,0.03)] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[17px] font-bold text-[#10243E]">
                  Report an issue
                </h2>
                <span className="text-[10px] font-bold tracking-[0.12em] text-[#3B6DA8] uppercase">
                  01 / Details
                </span>
              </div>

              {/* Building & Room Selects */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                    Building
                  </label>
                  <select
                    value={building}
                    onChange={(e) => handleBuildingChange(e.target.value as BuildingId)}
                    className="w-full rounded-xl border border-[#DCE6F2] bg-[#F7FAFD] px-3 py-2.5 text-[12.5px] font-semibold text-[#10243E] focus:outline-none focus:border-[#2563EB]"
                  >
                    {(Object.keys(CAMPUS_BUILDINGS) as BuildingId[]).map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                    Room
                  </label>
                  <select
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE6F2] bg-[#F7FAFD] px-3 py-2.5 text-[12.5px] font-semibold text-[#10243E] focus:outline-none focus:border-[#2563EB]"
                  >
                    {availableRooms.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Issue Category Pills */}
              <div>
                <label className="block text-[11px] font-medium text-[#64748B] mb-2">
                  Issue category
                </label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => {
                    const selected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border transition cursor-pointer ${
                          selected
                            ? 'bg-[#E8F1FD] border-[#9EC3F2] text-[#10243E]'
                            : 'bg-white border-[#E2EAF4] text-[#475569] hover:border-[#BFD4EE]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[11px] font-medium text-[#64748B] mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell us what went wrong..."
                  className="w-full rounded-xl border border-[#E2EAF4] bg-[#F5F8FC] px-3.5 py-2.5 text-[13px] text-[#10243E] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#2563EB] resize-none"
                />
              </div>

              {/* Photo preview if uploaded */}
              {photoPreview && (
                <div className="relative rounded-xl overflow-hidden border border-[#DCE6F2]">
                  <img
                    src={photoPreview}
                    alt="Upload preview"
                    className="w-full h-32 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoPreview(undefined)}
                    className="absolute top-2 right-2 bg-[#10243E]/80 text-white rounded-full p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Voice Hinglish + Add Photo */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleVoiceHinglish}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-[12.5px] font-semibold transition cursor-pointer ${
                    isListening
                      ? 'bg-[#FEECEF] border-[#F8B4C0] text-[#D92D4B]'
                      : 'bg-white border-[#DCE6F2] text-[#1D4E89] hover:bg-[#F7FAFE]'
                  }`}
                >
                  <span>{isListening ? 'Listening...' : 'Voice · Hinglish'}</span>
                  <Mic className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#DCE6F2] bg-white hover:bg-[#F7FAFE] text-[12.5px] font-semibold text-[#10243E] transition cursor-pointer"
                >
                  <span>{photoPreview ? 'Change photo' : 'Add photo'}</span>
                  <ImagePlus className="w-3.5 h-3.5 text-[#3B73B9]" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </div>
            </div>

            {/* Smart Duplicate Possible Match Card */}
            {possibleMatch && (
              <div className="rounded-2xl bg-[#EAF2FD] border border-[#CFE1F9] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold tracking-[0.1em] text-[#285B9E] uppercase">
                    <GitMerge className="w-3.5 h-3.5" />
                    Possible Match
                  </span>
                  <span className="text-[11px] font-bold text-[#1D4E89]">
                    🔥 {possibleMatch.affectedCount} affected
                  </span>
                </div>
                <p className="text-[13px] font-semibold text-[#10243E]">
                  {possibleMatch.category} issue already reported in {possibleMatch.room}.
                </p>
                <button
                  type="button"
                  onClick={handleAlsoAffected}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-[#F8FBFF] border border-[#D4E3F6] text-[13px] font-bold text-[#1D4E89] shadow-xs transition cursor-pointer"
                >
                  I&apos;m Also Affected
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Submit Report CTA */}
            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-[#13294B] hover:bg-[#1B3A69] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              <span>Submit Report</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-center text-[11.5px] text-[#7B8FA6] pb-1">
            Reports go directly to the campus response team.
          </p>
        </div>
      </div>

      {/* Simulated Room QR Scanner Modal */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0D1E36]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl border border-[#E6EDF5] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#1D4E89]" />
                <h3 className="font-display text-base font-bold text-[#10243E]">
                  Simulate Room QR Scan
                </h3>
              </div>
              <button
                onClick={() => setQrModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#64748B]">
              Select any campus room QR code to auto-populate location and check for live
              duplicate incidents:
            </p>
            <div className="space-y-2">
              {QR_PRESETS.map((preset) => (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => {
                    setBuilding(preset.building);
                    setRoom(preset.room);
                    setCategory(preset.suggestedCategory);
                    setQrModalOpen(false);
                  }}
                  className="w-full text-left p-3 rounded-xl border border-[#E2EAF4] hover:border-[#2563EB] hover:bg-[#F4F9FF] transition cursor-pointer"
                >
                  <p className="text-[10px] font-mono font-bold text-[#3563A9]">
                    {preset.code}
                  </p>
                  <p className="text-xs font-bold text-[#10243E] mt-0.5">{preset.label}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}