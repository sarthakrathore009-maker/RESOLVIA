import React from 'react';

interface ResolviaLogoProps {
  compact?: boolean;
}

export const ResolviaLogo: React.FC<ResolviaLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-8 h-8 rounded-[9px] bg-[#13294B] flex items-center justify-center shadow-sm">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M3 10.5L6.5 7L10 10.5L13.5 7L17 10.5L20.5 7"
            stroke="white"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M3 16.5L6.5 13L10 16.5L13.5 13L17 16.5L20.5 13"
            stroke="white"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.85"
          />
        </svg>
      </div>
      {!compact && (
        <span className="font-display font-extrabold tracking-[0.06em] text-[15px] text-[#10243E]">
          RESOLVIA
        </span>
      )}
    </div>
  );
};