'use client';

import Image from 'next/image';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CONFIG = {
  sm: {
    container: 'w-8 h-8 rounded-lg p-1',
    px: 24,
  },
  md: {
    container: 'w-10 h-10 rounded-xl p-1',
    px: 32,
  },
  lg: {
    container: 'w-14 h-14 rounded-2xl p-1.5',
    px: 44,
  },
} as const;

export function BrandLogo({ size = 'md' }: BrandLogoProps) {
  const cfg = SIZE_CONFIG[size];

  return (
    <div
      className={`${cfg.container} bg-[#1D4ED8] flex items-center justify-center shadow-sm shrink-0 overflow-hidden`}
    >
      <Image
        src="/logo.svg"
        alt="Logo KSU SIDI Mart"
        width={cfg.px}
        height={cfg.px}
        unoptimized
        priority
        className="w-full h-full object-contain"
      />
    </div>
  );
}
