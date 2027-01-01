'use client';

import { useEffect, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';

interface InlineDeleteConfirmProps {
  onConfirm: () => void;
  title: string;
  confirmLabel: string;
  cancelLabel: string;
  boxed?: boolean;
}

export function InlineDeleteConfirm({
  onConfirm,
  title,
  confirmLabel,
  cancelLabel,
  boxed = false,
}: InlineDeleteConfirmProps) {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirming(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirming]);

  if (confirming) {
    return (
      <div
        className={`inline-flex shrink-0 items-center gap-0.5 rounded border border-racing/60 bg-racing/15 px-1 ${
          boxed ? 'h-[34px]' : 'h-[20px]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setConfirming(false);
            onConfirm();
          }}
          title={confirmLabel}
          aria-label={confirmLabel}
          className="inline-flex items-center justify-center rounded px-1 py-0.5 font-mono text-[9.5px] font-semibold text-white transition-colors hover:bg-racing"
        >
          <Check className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          title={cancelLabel}
          aria-label={cancelLabel}
          className="inline-flex items-center justify-center rounded px-0.5 py-0.5 text-silver transition-colors hover:text-white"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      title={title}
      aria-label={title}
      className={
        boxed
          ? 'inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-md border border-silver/20 bg-carbon text-silver transition-colors hover:border-racing/60 hover:bg-racing/15 hover:text-racing'
          : 'inline-flex shrink-0 items-center justify-center rounded p-0.5 text-silver transition-colors hover:text-racing'
      }
    >
      <Trash2 className={boxed ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
    </button>
  );
}
