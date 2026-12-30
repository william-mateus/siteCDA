import React from 'react';
import logoCda from '../assets/logocdaPNG.png';

export default function BrandLogo({ size = 'md', className = '' }) {
  const sizeClasses = {
    sm: 'w-8 h-8 ring-1',
    md: 'w-10 h-10 ring-2',
    lg: 'w-16 h-16 ring-2',
  };

  return (
    <div
      className={`rounded-full overflow-hidden bg-black ring-red-500/50 shadow-[0_0_24px_rgba(239,68,68,0.35)] shrink-0 ${sizeClasses[size] || sizeClasses.md} ${className}`}
    >
      <img
        src={logoCda}
        alt="Logo QG da CDA"
        className="w-full h-full object-cover scale-[1.37] select-none"
        style={{ objectPosition: '50% 51%' }}
        draggable={false}
      />
    </div>
  );
}
