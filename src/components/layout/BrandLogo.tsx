'use client';

import Image from 'next/image';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CONFIG = {
  sm: {
    container: 'w-8 h-8 rounded-lg',
    px: 32,
  },
  md: {
    container: 'w-9 h-9 rounded-lg',
    px: 36,
  },
  lg: {
    container: 'w-14 h-14 rounded-xl',
    px: 56,
  },
} as const;

export function BrandLogo({ size = 'md' }: BrandLogoProps) {
  const cfg = SIZE_CONFIG[size];

  return (
    <div
      className={`${cfg.container} flex items-center justify-center shrink-0 overflow-hidden`}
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
