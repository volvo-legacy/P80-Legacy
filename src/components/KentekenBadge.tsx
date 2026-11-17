import React from 'react';

interface KentekenBadgeProps {
  kenteken: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export function KentekenBadge({ kenteken, size = 'md', className = '' }: KentekenBadgeProps) {
  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 tracking-wider gap-1.5 h-6',
    md: 'text-sm px-2.5 py-1 tracking-widest gap-2 h-8',
    lg: 'text-lg px-3.5 py-1.5 tracking-widest gap-2.5 h-10',
    xl: 'text-2xl px-5 py-2 tracking-widest gap-3 h-14'
  };

  const euSizeClasses = {
    sm: 'text-[8px] px-1',
    md: 'text-[9px] px-1.5',
    lg: 'text-xs px-2',
    xl: 'text-sm px-2.5'
  };

  return (
    <div
      className={`inline-flex items-center bg-[#F1C40F] border-2 border-neutral-900 rounded-[4px] shadow-sm font-bold font-mono text-neutral-950 select-none overflow-hidden ${sizeClasses[size]} ${className}`}
      title={`Nederlands kenteken: ${kenteken}`}
    >
      {/* EU NL blauwe strook */}
      <div className={`-my-2 -ml-3 bg-[#003399] text-white flex flex-col items-center justify-center font-sans font-semibold h-[150%] ${euSizeClasses[size]}`}>
        <span className="text-[10px] leading-none mb-0.5 text-yellow-300">★</span>
        <span className="font-bold tracking-tighter text-[10px]">NL</span>
      </div>

      <span className="font-extrabold uppercase tracking-widest drop-shadow-xs">
        {kenteken}
      </span>
    </div>
  );
}
