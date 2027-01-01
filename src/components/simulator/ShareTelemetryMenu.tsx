'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Download, Link2, Share2 } from 'lucide-react';
import type { Dictionary } from '@/i18n/get-dictionary';
import {
  downloadTelemetryCardPng,
  type TelemetryCardPayload,
} from '@/lib/telemetry-card';

interface ShareTelemetryMenuProps {
  dict: Dictionary['simulator']['share'];
  buildShareUrl: () => string;
  buildCardPayload: () => TelemetryCardPayload;
}

export function ShareTelemetryMenu({
  dict,
  buildShareUrl,
  buildCardPayload,
}: ShareTelemetryMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleCopyLink = async () => {
    const url = buildShareUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
      setOpen(false);
    }, 1100);
  };

  const handleDownloadPng = () => {
    downloadTelemetryCardPng(buildCardPayload());
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded border border-silver/20 bg-anthracite px-2.5 py-1 font-mono text-[10px] font-medium text-white transition-colors hover:border-racing/60 hover:bg-anthracite/80"
      >
        <Share2 className="h-3 w-3 text-racing" />
        <span>{dict.button}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="animate-telemetry-in absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-silver/20 bg-anthracite/95 p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.72)] backdrop-blur-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleCopyLink}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-mono text-[11px] font-medium text-white transition-colors hover:bg-carbon/85"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <Link2 className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            )}
            <span className={copied ? 'text-emerald-400' : ''}>
              {copied ? dict.copied : dict.copyLink}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleDownloadPng}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-mono text-[11px] font-medium text-white transition-colors hover:bg-carbon/85"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-racing" />
            <span>{dict.downloadPng}</span>
          </button>
        </div>
      )}
    </div>
  );
}
