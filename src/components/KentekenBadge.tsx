import React from 'react';

interface KentekenBadgeProps {
  kenteken: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export function KentekenBadge({ kenteken, size = 'md', className = '' }: KentekenBadgeProps) {
  const sizeClasses = {
    sm: 'text-xs px-2 h-6',
    md: 'text-sm px-2.5 h-8',
    lg: 'text-lg px-3.5 h-10',
    xl: 'text-2xl px-5 h-14'
  };

  return (
    <div
      className={`inline-flex items-center justify-center bg-[#F1C40F] rounded-sm font-bold font-mono tracking-widest uppercase text-neutral-950 select-none whitespace-nowrap ${sizeClasses[size]} ${className}`}
      title={`Nederlands kenteken: ${kenteken}`}
    >
      {kenteken}
    </div>
  );
}
