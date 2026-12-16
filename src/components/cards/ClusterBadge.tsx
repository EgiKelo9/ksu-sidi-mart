'use client';

import { CLUSTER_TOKENS } from '@/lib/designTokens';
import type { FsnClusterLabel } from '@/types/clustering';

interface ClusterShapeIconProps {
  klaster: FsnClusterLabel;
  size?: number;
  className?: string;
}

export function ClusterShapeIcon({
  klaster,
  size = 8,
  className = '',
}: ClusterShapeIconProps) {
  const token = CLUSTER_TOKENS[klaster];

  if (token.shape === 'circle') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 10 10"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <circle cx="5" cy="5" r="4.5" fill={token.color} />
      </svg>
    );
  }

  if (token.shape === 'triangle') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 10 10"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <polygon points="5,0.8 9.5,9.2 0.5,9.2" fill={token.color} />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 10 10"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="8" height="8" rx="1.8" fill={token.color} />
    </svg>
  );
}

interface ClusterBadgeProps {
  klaster: FsnClusterLabel;
  label?: string;
  size?: 'sm' | 'md';
}

export function ClusterBadge({
  klaster,
  label,
  size = 'sm',
}: ClusterBadgeProps) {
  const token = CLUSTER_TOKENS[klaster];
  const padClass = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border whitespace-nowrap ${padClass}`}
      style={{
        backgroundColor: token.bg,
        color: token.text,
        borderColor: token.border,
      }}
    >
      <ClusterShapeIcon klaster={klaster} size={8} />
      <span>{label ?? token.label}</span>
    </span>
  );
}
