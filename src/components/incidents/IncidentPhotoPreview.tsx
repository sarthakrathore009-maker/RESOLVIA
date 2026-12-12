import React from 'react';
import { Globe, AlertCircle } from 'lucide-react';

interface IncidentPhotoPreviewProps {
  src?: string;
  room: string;
  badgeText?: string;
  heightClass?: string;
}

export const IncidentPhotoPreview: React.FC<IncidentPhotoPreviewProps> = ({
  src,
  room,
  badgeText,
  heightClass = 'h-48',
}) => {
  if (src) {
    return (
      <div className={`relative rounded-xl overflow-hidden border border-[#DCE6F2] ${heightClass}`}>
        <img src={src} alt={`Evidence from ${room}`} className="w-full h-full object-cover" />
        {badgeText && (
          <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-white/95 text-[#10243E] text-[10px] font-bold tracking-wider uppercase shadow-sm">
            {badgeText}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative rounded-xl overflow-hidden border border-[#DCE6F2] bg-gradient-to-br from-[#CBD5E1] via-[#94A3B8] to-[#64748B] flex items-center justify-center p-4 ${heightClass}`}
    >
      {/* Classroom background subtle silhouettes */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.45),transparent_55%)]" />
      <div className="relative z-10 w-[76%] max-w-[240px] rounded-lg bg-[#0F172A] p-2 shadow-xl border border-slate-700">
        <div className="rounded bg-gradient-to-br from-[#133262] to-[#0B1F42] px-4 py-5 flex flex-col items-center text-center text-white">
          <div className="relative mb-2">
            <Globe className="w-6 h-6 text-sky-300/90" />
            <AlertCircle className="w-3.5 h-3.5 text-rose-400 fill-[#0B1F42] absolute -bottom-0.5 -right-1" />
          </div>
          <p className="text-[11px] font-bold tracking-tight">No Internet Connection</p>
          <p className="text-[8px] text-sky-200/75 mt-1 leading-tight">
            {room} · Unable to reach campus portal
          </p>
          <span className="mt-2.5 px-2.5 py-0.5 rounded bg-white/15 text-[8px] font-semibold">
            Try again
          </span>
        </div>
        <div className="mx-auto mt-1.5 w-8 h-1 rounded-full bg-slate-600" />
      </div>

      {badgeText && (
        <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-white/95 text-[#10243E] text-[10px] font-bold tracking-wider uppercase shadow-sm">
          {badgeText}
        </span>
      )}
    </div>
  );
};