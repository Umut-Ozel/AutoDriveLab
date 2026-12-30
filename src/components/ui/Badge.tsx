import type { ReactNode } from 'react';

interface BadgeProps {
  children: ReactNode;
  className?: string;
}

export function Badge({ children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded border border-silver/20 bg-carbon/80 px-2.5 py-0.5 font-mono text-xs font-medium tracking-wider text-silver ${className}`}
    >
      {children}
    </span>
  );
}
