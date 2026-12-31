'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { Box, ChevronLeft, ChevronRight, Download, Images } from 'lucide-react';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { VehicleGalleryItem, VehicleWithBrand } from '@/types/vehicle';
import { StudioTelemetryPlaceholder } from './StudioTelemetryPlaceholder';

interface VehicleGalleryProps {
  vehicle: VehicleWithBrand;
  vehicleId: string;
  vehicleSlug: string;
  vehicleTitle: string;
  gallery: VehicleGalleryItem[];
  model3dUrl?: string | null;
  dict: Dictionary['detail']['gallery'];
  /**
   * Optional callback hook for future Supabase wallpaper download counter.
   */
  onDownload?: (payload: { vehicleId: string; imageUrl: string }) => void;
}

type ViewMode = 'photos' | '3d';

export function VehicleGallery({
  vehicle,
  vehicleId,
  vehicleSlug,
  vehicleTitle,
  gallery,
  model3dUrl,
  dict,
  onDownload,
}: VehicleGalleryProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('photos');
  const [activeIndex, setActiveIndex] = useState(0);

  const safeGallery: VehicleGalleryItem[] = gallery.filter((item) =>
    Boolean(item?.url?.trim())
  );

  const hasPhotos = safeGallery.length > 0;
  const currentItem = hasPhotos
    ? safeGallery[activeIndex] ?? safeGallery[0]
    : null;
  const hasMultiple = safeGallery.length > 1;

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev === 0 ? safeGallery.length - 1 : prev - 1));
  }, [safeGallery.length]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev === safeGallery.length - 1 ? 0 : prev + 1));
  }, [safeGallery.length]);

  useEffect(() => {
    if (viewMode !== 'photos' || !hasMultiple) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, hasMultiple, handlePrev, handleNext]);

  const handleDownloadClick = () => {
    if (!currentItem) return;
    // Future Supabase download counter hook
    onDownload?.({ vehicleId, imageUrl: currentItem.url });
  };

  const extension = currentItem?.url.split('.').pop() || 'jpg';
  const downloadFilename = `${vehicleSlug}-${activeIndex + 1}.${extension}`;

  return (
    <div className="space-y-3.5">
      {/* Top Mode Switcher: Photos | 3D View */}
      <div className="flex items-center justify-between gap-3">
        <div
          className="inline-flex items-center rounded-md border border-silver/20 bg-anthracite p-1"
          role="tablist"
          aria-label="Media view mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'photos'}
            onClick={() => setViewMode('photos')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded px-3.5 py-1.5 font-mono text-xs font-medium tracking-wide transition-colors ${
              viewMode === 'photos'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            <Images className="h-3.5 w-3.5" />
            {dict.photosTab}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === '3d'}
            onClick={() => setViewMode('3d')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded px-3.5 py-1.5 font-mono text-xs font-medium tracking-wide transition-colors ${
              viewMode === '3d'
                ? 'bg-racing text-white'
                : 'text-silver hover:text-white'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            {dict.model3dTab}
          </button>
        </div>

        {viewMode === 'photos' && hasPhotos && (
          <span className="telemetry-num font-mono text-xs text-silver">
            {String(activeIndex + 1).padStart(2, '0')} /{' '}
            {String(safeGallery.length).padStart(2, '0')}
          </span>
        )}
      </div>

      {/* Main Viewport */}
      {viewMode === 'photos' ? (
        hasPhotos && currentItem ? (
          <div className="space-y-3">
            <div className="group relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-silver/15 bg-anthracite">
              <Image
                src={currentItem.url}
                alt={`${vehicleTitle}${currentItem.label ? ` — ${currentItem.label}` : ''}`}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover transition-opacity duration-300"
              />

              {/* Subtle bottom vignette for readable overlay controls */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-carbon/85 via-carbon/30 to-transparent" />

              {/* Previous / Next Navigation Arrows */}
              <button
                type="button"
                onClick={handlePrev}
                disabled={!hasMultiple}
                aria-label={dict.previous}
                className={`absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-silver/25 bg-carbon/80 text-white backdrop-blur-sm transition-all ${
                  hasMultiple
                    ? 'hover:border-silver/50 hover:bg-carbon'
                    : 'cursor-not-allowed opacity-35'
                }`}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={!hasMultiple}
                aria-label={dict.next}
                className={`absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-silver/25 bg-carbon/80 text-white backdrop-blur-sm transition-all ${
                  hasMultiple
                    ? 'hover:border-silver/50 hover:bg-carbon'
                    : 'cursor-not-allowed opacity-35'
                }`}
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              {/* Bottom-left metadata label & resolution */}
              {(currentItem.label || currentItem.resolution) && (
                <div className="absolute bottom-3 left-3 flex max-w-[56%] items-center gap-2 rounded-md border border-silver/20 bg-carbon/85 px-2.5 py-1.5 backdrop-blur-sm sm:bottom-3.5 sm:left-3.5 sm:max-w-none sm:px-3">
                  {currentItem.label && (
                    <span className="truncate font-mono text-[10px] font-medium text-white sm:text-[11px]">
                      {currentItem.label}
                    </span>
                  )}
                  {currentItem.label && currentItem.resolution && (
                    <span
                      className="hidden h-3 w-px bg-silver/30 sm:inline-block"
                      aria-hidden="true"
                    />
                  )}
                  {currentItem.resolution && (
                    <span className="telemetry-num hidden font-mono text-[11px] text-silver sm:inline">
                      {currentItem.resolution}
                    </span>
                  )}
                </div>
              )}

              {/* Bottom-right Download Button */}
              <a
                href={currentItem.url}
                download={downloadFilename}
                onClick={handleDownloadClick}
                data-vehicle-id={vehicleId}
                className="absolute bottom-3 right-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-silver/25 bg-carbon/85 px-3 py-1.5 font-mono text-[11px] font-medium text-white backdrop-blur-sm transition-colors hover:border-silver/50 hover:bg-anthracite sm:bottom-3.5 sm:right-3.5 sm:gap-2 sm:px-3.5 sm:text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                {dict.download}
              </a>
            </div>

            {/* Thumbnail Strip */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {safeGallery.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={`${item.url}-${idx}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`${vehicleTitle} ${idx + 1}`}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`relative aspect-[16/10] w-24 shrink-0 overflow-hidden rounded-md border-2 bg-anthracite transition-all ${
                      isSelected
                        ? 'border-racing opacity-100'
                        : 'border-silver/15 opacity-60 hover:border-silver/40 hover:opacity-100'
                    }`}
                  >
                    <Image
                      src={item.url}
                      alt={item.label ?? `${vehicleTitle} ${idx + 1}`}
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-silver/15 bg-carbon">
            <StudioTelemetryPlaceholder vehicle={vehicle} variant="gallery" />
          </div>
        )
      ) : (
        /* 3D View Slot */
        <div className="flex aspect-[16/10] w-full flex-col items-center justify-center rounded-xl border border-silver/15 bg-anthracite bg-cockpit-grid p-8 text-center">
          {model3dUrl ? (
            <div
              className="flex h-full w-full items-center justify-center"
              data-model-3d-url={model3dUrl}
            >
              <p className="font-mono text-xs text-silver">{model3dUrl}</p>
            </div>
          ) : (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-silver/20 bg-carbon/90 text-silver">
                <Box className="h-7 w-7" strokeWidth={1.5} />
              </div>
              <p className="mt-4 font-mono text-sm font-semibold uppercase tracking-[0.18em] text-white">
                {dict.comingSoonTitle}
              </p>
              <p className="mt-2 max-w-sm text-xs leading-relaxed text-silver">
                {dict.comingSoonDesc}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
