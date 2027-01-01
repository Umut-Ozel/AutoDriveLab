'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Activity, ArrowLeft } from 'lucide-react';
import type { Locale } from '@/i18n/config';

interface SimulatorCockpitHeaderProps {
  locale: Locale;
  backLabel: string;
  title: string;
  physicsBadge: string;
  rightSlot?: ReactNode;
}

export function SimulatorCockpitHeader({
  locale,
  backLabel,
  title,
  physicsBadge,
  rightSlot,
}: SimulatorCockpitHeaderProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-silver/15 pb-3 lg:mb-3 lg:shrink-0 lg:pb-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Link
          href={`/${locale}/simulator`}
          className="inline-flex items-center gap-1.5 rounded-md border border-silver/20 bg-anthracite px-3 py-1.5 font-mono text-[11px] font-medium tracking-wide text-white transition-colors hover:border-silver/40 hover:bg-anthracite/80"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-silver" />
          {backLabel}
        </Link>

        <h1 className="truncate text-lg font-semibold tracking-tight text-white sm:text-xl">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        {rightSlot}
        <span className="hidden items-center gap-1.5 rounded border border-silver/20 bg-anthracite px-2.5 py-1 font-mono text-[10px] font-medium text-silver sm:inline-flex">
          <Activity className="h-3 w-3 text-racing" />
          {physicsBadge}
        </span>
      </div>
    </div>
  );
}
