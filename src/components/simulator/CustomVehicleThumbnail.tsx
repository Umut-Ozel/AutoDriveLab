import type { VehicleWithBrand } from '@/types/vehicle';
import {
  inferVehicleSegment,
  type VehicleSegment,
} from '@/lib/physics/core';

interface CustomVehicleThumbnailProps {
  vehicle: VehicleWithBrand;
}

const SEGMENT_TAG: Record<VehicleSegment, string> = {
  hatchback: 'HB',
  sedan: 'SED',
  wagon: 'WGN',
  suv: 'SUV',
  coupe: 'CPE',
  supercar: 'SUP',
};

function SegmentSilhouette({ segment }: { segment: VehicleSegment }) {
  switch (segment) {
    case 'hatchback':
      return (
        <svg viewBox="0 0 64 26" className="h-7 w-12" aria-hidden="true">
          <path
            d="M8 18.5 L9.5 11.5 L15 6.5 L35 6.5 L46 11.5 L55.5 13 L56.5 18.5 L51 18.5 A4.5 4.5 0 0 0 42 18.5 L22 18.5 A4.5 4.5 0 0 0 13 18.5 Z"
            fill="#141418"
            stroke="#E4E4E7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M15.5 11.5 L19 7.8 L34 7.8 L42 11.5 Z"
            fill="rgba(220,38,38,0.18)"
            stroke="rgba(220,38,38,0.55)"
            strokeWidth="0.9"
          />
          <circle cx="17.5" cy="18.8" r="3.6" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <circle cx="46.5" cy="18.8" r="3.6" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <line x1="53.5" y1="14.2" x2="56.5" y2="14.5" stroke="#DC2626" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'wagon':
      return (
        <svg viewBox="0 0 64 26" className="h-7 w-12" aria-hidden="true">
          <path
            d="M6 18.5 L7.5 11.5 L11.5 6.8 L37 6.8 L47 11.5 L57 13 L58 18.5 L52 18.5 A4.5 4.5 0 0 0 43 18.5 L21 18.5 A4.5 4.5 0 0 0 12 18.5 Z"
            fill="#141418"
            stroke="#E4E4E7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M12.5 11.5 L15 8.1 L36 8.1 L43.5 11.5 Z"
            fill="rgba(220,38,38,0.18)"
            stroke="rgba(220,38,38,0.55)"
            strokeWidth="0.9"
          />
          <circle cx="16.5" cy="18.8" r="3.6" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <circle cx="47.5" cy="18.8" r="3.6" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <line x1="55" y1="14.2" x2="58" y2="14.5" stroke="#DC2626" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'suv':
      return (
        <svg viewBox="0 0 64 26" className="h-7 w-12" aria-hidden="true">
          <path
            d="M7 17.5 L8.5 10 L13 4.8 L38.5 4.8 L46.5 10 L56.5 11.2 L57.5 17.5 L52 17.5 A4.8 4.8 0 0 0 42.4 17.5 L21.6 17.5 A4.8 4.8 0 0 0 12 17.5 Z"
            fill="#141418"
            stroke="#E4E4E7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M13.5 10 L16 6.2 L37.5 6.2 L43.5 10 Z"
            fill="rgba(220,38,38,0.18)"
            stroke="rgba(220,38,38,0.55)"
            strokeWidth="0.9"
          />
          <circle cx="16.8" cy="18.2" r="4.1" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <circle cx="47.2" cy="18.2" r="4.1" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <line x1="54.5" y1="12.6" x2="57.5" y2="13" stroke="#DC2626" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'sedan':
      return (
        <svg viewBox="0 0 64 26" className="h-7 w-12" aria-hidden="true">
          <path
            d="M6 18.5 L7.5 13 L15 11.8 L22.5 7 L38.5 7 L47.5 11.8 L57 13.2 L58 18.5 L52 18.5 A4.4 4.4 0 0 0 43.2 18.5 L20.8 18.5 A4.4 4.4 0 0 0 12 18.5 Z"
            fill="#141418"
            stroke="#E4E4E7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M19 11.8 L24 8.3 L37.5 8.3 L44 11.8 Z"
            fill="rgba(220,38,38,0.18)"
            stroke="rgba(220,38,38,0.55)"
            strokeWidth="0.9"
          />
          <circle cx="16.4" cy="18.8" r="3.6" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <circle cx="47.6" cy="18.8" r="3.6" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <line x1="55" y1="14.4" x2="58" y2="14.8" stroke="#DC2626" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'supercar':
      return (
        <svg viewBox="0 0 64 26" className="h-7 w-12" aria-hidden="true">
          <path
            d="M5 18.8 L7 13 L18 11.5 L27 7.8 L41 7.8 L52 12.2 L59 14 L59.5 18.8 L53 18.8 A4.3 4.3 0 0 0 44.4 18.8 L19.6 18.8 A4.3 4.3 0 0 0 11 18.8 Z"
            fill="#141418"
            stroke="#E4E4E7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M21 11.5 L28 9 L40 9 L48 12 Z"
            fill="rgba(220,38,38,0.22)"
            stroke="rgba(220,38,38,0.6)"
            strokeWidth="0.9"
          />
          <line x1="6.5" y1="10.2" x2="11.5" y2="10.2" stroke="#DC2626" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="15.3" cy="19" r="3.5" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <circle cx="48.7" cy="19" r="3.5" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <line x1="56.5" y1="15" x2="59.5" y2="15.5" stroke="#DC2626" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'coupe':
    default:
      return (
        <svg viewBox="0 0 64 26" className="h-7 w-12" aria-hidden="true">
          <path
            d="M6 18.5 L8 12.8 L18 11.4 L26 7.2 L40 7.2 L49 11.8 L57.5 13.5 L58.5 18.5 L52.5 18.5 A4.4 4.4 0 0 0 43.7 18.5 L20.3 18.5 A4.4 4.4 0 0 0 11.5 18.5 Z"
            fill="#141418"
            stroke="#E4E4E7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M20 11.4 L26.5 8.4 L39 8.4 L45.5 11.6 Z"
            fill="rgba(220,38,38,0.18)"
            stroke="rgba(220,38,38,0.55)"
            strokeWidth="0.9"
          />
          <circle cx="15.9" cy="18.8" r="3.6" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <circle cx="48.1" cy="18.8" r="3.6" fill="#0B0B0D" stroke="#71717A" strokeWidth="1.3" />
          <line x1="55.5" y1="14.6" x2="58.5" y2="15" stroke="#DC2626" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
}

export function CustomVehicleThumbnail({ vehicle }: CustomVehicleThumbnailProps) {
  const segment = inferVehicleSegment(vehicle);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-carbon">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(220,38,38,0.14),transparent_68%)]" />
      <SegmentSilhouette segment={segment} />
      <span className="pointer-events-none absolute right-1 top-0.5 font-mono text-[7px] font-semibold tracking-wider text-silver/75">
        {SEGMENT_TAG[segment]}
      </span>
    </div>
  );
}
