'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BodyType, Drivetrain, VehicleWithBrand } from '@/types/vehicle';
import {
  clamp,
  getCatalogDrivetrainProfile,
  sanitizeVehiclePhysics,
  SEGMENT_DEFAULTS,
  type AspirationType,
  type BrakeSystemType,
  type TireClass,
  type VehicleSegment,
} from '@/lib/physics/core';

export const CUSTOM_VEHICLES_STORAGE_KEY = 'autodrivelab_custom_vehicles';
const CUSTOM_EVENT_NAME = 'autodrivelab:custom-vehicles-updated';

export interface CustomVehicleDraft {
  id: string;
  name: string;
  segment: VehicleSegment;
  drivetrain: Drivetrain;
  aspiration: AspirationType;
  horsepower: number;
  torqueNm: number;
  weightKg: number;
  tireClass: TireClass;
  brakeType: BrakeSystemType;
  /** Optional advanced physics overrides (empty -> core.ts class defaults) */
  cd?: number;
  frontalAreaM2?: number;
  redlineRpm?: number;
  gearCount?: number;
  finalDrive?: number;
}

function segmentToBodyType(segment: VehicleSegment): BodyType {
  if (segment === 'supercar') return 'supercar';
  if (segment === 'coupe') return 'coupe';
  if (segment === 'suv') return 'suv';
  return 'sedan';
}

export function createBlankCustomDraft(): CustomVehicleDraft {
  return {
    id: `cv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    segment: 'coupe',
    drivetrain: 'RWD',
    aspiration: 'turbo_hybrid',
    horsepower: 420,
    torqueNm: 540,
    weightKg: 1520,
    tireClass: 'uhp',
    brakeType: 'steel',
  };
}

/**
 * Clones any existing catalog or custom vehicle into a customizable draft.
 */
export function vehicleToCustomDraft(
  vehicle: VehicleWithBrand,
  copyLabel = 'Custom'
): CustomVehicleDraft {
  const phys = sanitizeVehiclePhysics(vehicle);
  const catProfile = getCatalogDrivetrainProfile(vehicle.slug);
  const existingName = vehicle.isCustom
    ? vehicle.model
    : `${vehicle.brand.name} ${vehicle.model} ${vehicle.trim}`.trim();

  return {
    id: `cv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${existingName} (${copyLabel})`,
    segment: phys.segment,
    drivetrain: phys.drivetrain,
    aspiration: phys.aspiration,
    horsepower: Math.round(phys.powerPs),
    torqueNm: Math.round(vehicle.torque_nm || 450),
    weightKg: Math.round(phys.massKg),
    tireClass: phys.tireClass,
    brakeType: phys.factoryBrakeType,
    cd: phys.cd,
    frontalAreaM2: phys.frontalAreaM2,
    redlineRpm: vehicle.specs?.redline_rpm,
    gearCount:
      vehicle.specs?.customPhysics?.gearCount ?? catProfile?.gearRatios.length,
    finalDrive:
      vehicle.specs?.customPhysics?.finalDrive ?? catProfile?.finalDrive,
  };
}

/**
 * Converts a CustomVehicleDraft into a full VehicleWithBrand understood by
 * all 4 physics engines (Acceleration, Drag, Braking, Aero) and 3D Tunnel.
 */
export function draftToVehicleWithBrand(
  draft: CustomVehicleDraft
): VehicleWithBrand {
  const segDef = SEGMENT_DEFAULTS[draft.segment] ?? SEGMENT_DEFAULTS.coupe;
  const bodyType = segmentToBodyType(draft.segment);
  const hp = clamp(Math.round(draft.horsepower || 200), 60, 2500);
  const torque = clamp(Math.round(draft.torqueNm || 300), 80, 3000);
  const weight = clamp(Math.round(draft.weightKg || segDef.massKg), 750, 3500);

  const engineLabel =
    draft.aspiration === 'electric'
      ? { tr: 'Elektrikli Motor (Özel)', en: 'Electric Motor (Custom)' }
      : draft.aspiration === 'na'
        ? { tr: 'Atmosferik Motor (Özel)', en: 'Naturally Aspirated (Custom)' }
        : { tr: 'Turbo / Hibrit Motor (Özel)', en: 'Turbo / Hybrid (Custom)' };

  const gearCount =
    draft.gearCount && Number.isFinite(draft.gearCount)
      ? Math.round(clamp(draft.gearCount, 1, 9))
      : undefined;

  const transLabel =
    draft.aspiration === 'electric'
      ? { tr: `${gearCount ?? 2} İleri EV`, en: `${gearCount ?? 2}-Speed EV` }
      : {
          tr: `${gearCount ?? 7} İleri Çift Kavrama`,
          en: `${gearCount ?? 7}-Speed Dual-Clutch`,
        };

  return {
    id: `custom-${draft.id}`,
    slug: `custom-${draft.id}`,
    brand_id: 'custom-sandbox',
    brand: {
      id: 'custom-sandbox',
      slug: 'custom',
      name: 'Custom',
      country: { tr: 'Özel Sandbox', en: 'Custom Sandbox' },
    },
    model: draft.name.trim() || 'Custom Build',
    trim: '',
    year: new Date().getFullYear(),
    body_type: bodyType,
    is_featured: false,
    isCustom: true,
    horsepower: hp,
    torque_nm: torque,
    zero_to_hundred_sec: 4.5,
    tagline: { tr: 'Özel Sandbox Aracı', en: 'Custom Sandbox Vehicle' },
    description: { tr: 'Kullanıcı tanımlı özel araç.', en: 'User-defined custom vehicle.' },
    gallery: [],
    model3dUrl: null,
    specs: {
      engine: engineLabel,
      displacement_cc: draft.aspiration === 'electric' ? null : 3000,
      transmission: transLabel,
      drivetrain: draft.drivetrain,
      fuel_type: draft.aspiration === 'electric' ? 'electric' : 'petrol',
      top_speed_kmh: 0, // let physics solver determine Vmax cleanly
      weight_kg: weight,
      dimensions_mm: {
        length: segDef.lengthMm,
        width: segDef.widthMm,
        height: segDef.heightMm,
        wheelbase: Math.round(segDef.wheelbaseM * 1000),
      },
      redline_rpm:
        draft.redlineRpm && Number.isFinite(draft.redlineRpm)
          ? Math.round(clamp(draft.redlineRpm, 4500, 18000))
          : undefined,
      customPhysics: {
        segment: draft.segment,
        aspiration: draft.aspiration,
        tireClass: draft.tireClass,
        brakeType: draft.brakeType,
        cd:
          draft.cd && Number.isFinite(draft.cd)
            ? clamp(draft.cd, 0.18, 0.6)
            : undefined,
        frontalAreaM2:
          draft.frontalAreaM2 && Number.isFinite(draft.frontalAreaM2)
            ? clamp(draft.frontalAreaM2, 1.6, 3.2)
            : undefined,
        gearCount,
        finalDrive:
          draft.finalDrive && Number.isFinite(draft.finalDrive)
            ? clamp(draft.finalDrive, 2.0, 12.0)
            : undefined,
      },
    },
    created_at: new Date().toISOString(),
  };
}

export function loadCustomDrafts(): CustomVehicleDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_VEHICLES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomVehicleDraft =>
        Boolean(item && typeof item.id === 'string' && typeof item.name === 'string')
    );
  } catch {
    return [];
  }
}

export function saveCustomDrafts(drafts: CustomVehicleDraft[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CUSTOM_VEHICLES_STORAGE_KEY,
      JSON.stringify(drafts)
    );
    window.dispatchEvent(new Event(CUSTOM_EVENT_NAME));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Compact URL-safe Base64 encoding for sharing custom vehicles in query strings.
 */
export function encodeCustomDraft(draft: CustomVehicleDraft): string {
  try {
    const compact: Record<string, unknown> = {
      i: draft.id,
      n: draft.name,
      s: draft.segment,
      d: draft.drivetrain,
      a: draft.aspiration,
      p: draft.horsepower,
      t: draft.torqueNm,
      w: draft.weightKg,
      r: draft.tireClass,
      b: draft.brakeType,
    };
    if (draft.cd !== undefined) compact.cd = draft.cd;
    if (draft.frontalAreaM2 !== undefined) compact.fa = draft.frontalAreaM2;
    if (draft.redlineRpm !== undefined) compact.rl = draft.redlineRpm;
    if (draft.gearCount !== undefined) compact.gc = draft.gearCount;
    if (draft.finalDrive !== undefined) compact.fd = draft.finalDrive;

    const json = JSON.stringify(compact);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeCustomDraft(token: string | null | undefined): CustomVehicleDraft | null {
  if (!token) return null;
  try {
    const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const binary = atob(normalized + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const obj = JSON.parse(json) as Record<string, unknown>;

    if (typeof obj.n !== 'string') return null;

    return {
      id: typeof obj.i === 'string' && obj.i ? obj.i : `shared-${Date.now().toString(36)}`,
      name: obj.n.slice(0, 60),
      segment: (obj.s as VehicleSegment) || 'coupe',
      drivetrain: (obj.d as Drivetrain) || 'RWD',
      aspiration: (obj.a as AspirationType) || 'turbo_hybrid',
      horsepower: typeof obj.p === 'number' ? obj.p : 400,
      torqueNm: typeof obj.t === 'number' ? obj.t : 500,
      weightKg: typeof obj.w === 'number' ? obj.w : 1550,
      tireClass: (obj.r as TireClass) || 'uhp',
      brakeType: (obj.b as BrakeSystemType) || 'steel',
      cd: typeof obj.cd === 'number' ? obj.cd : undefined,
      frontalAreaM2: typeof obj.fa === 'number' ? obj.fa : undefined,
      redlineRpm: typeof obj.rl === 'number' ? obj.rl : undefined,
      gearCount: typeof obj.gc === 'number' ? obj.gc : undefined,
      finalDrive: typeof obj.fd === 'number' ? obj.fd : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * React hook managing user-saved custom vehicles + any URL-shared transient custom vehicles.
 */
export function useCustomVehicles(
  catalogVehicles: VehicleWithBrand[],
  urlSharedDrafts: CustomVehicleDraft[] = []
) {
  const [savedDrafts, setSavedDrafts] = useState<CustomVehicleDraft[]>([]);
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set());

  const reload = useCallback(() => {
    setSavedDrafts(loadCustomDrafts());
  }, []);

  useEffect(() => {
    reload();
    const onUpdate = () => reload();
    window.addEventListener('storage', onUpdate);
    window.addEventListener(CUSTOM_EVENT_NAME, onUpdate);
    return () => {
      window.removeEventListener('storage', onUpdate);
      window.removeEventListener(CUSTOM_EVENT_NAME, onUpdate);
    };
  }, [reload]);

  const mergedDrafts = useMemo(() => {
    const byId = new Map<string, CustomVehicleDraft>();
    for (const d of savedDrafts) {
      if (!deletedIds.has(d.id)) byId.set(d.id, d);
    }
    for (const shared of urlSharedDrafts) {
      if (!deletedIds.has(shared.id) && !byId.has(shared.id)) {
        byId.set(shared.id, shared);
      }
    }
    return Array.from(byId.values());
  }, [savedDrafts, urlSharedDrafts, deletedIds]);

  const customVehicles = useMemo(
    () => mergedDrafts.map(draftToVehicleWithBrand),
    [mergedDrafts]
  );

  const allVehicles = useMemo(
    () => [...customVehicles, ...catalogVehicles],
    [customVehicles, catalogVehicles]
  );

  const upsertDraft = useCallback((draft: CustomVehicleDraft) => {
    setDeletedIds((prev) => {
      if (!prev.has(draft.id)) return prev;
      const nextSet = new Set(prev);
      nextSet.delete(draft.id);
      return nextSet;
    });
    const current = loadCustomDrafts();
    const idx = current.findIndex((d) => d.id === draft.id);
    const next =
      idx >= 0
        ? current.map((d) => (d.id === draft.id ? draft : d))
        : [draft, ...current];
    saveCustomDrafts(next);
    setSavedDrafts(next);
    return draftToVehicleWithBrand(draft);
  }, []);

  const deleteDraft = useCallback((id: string) => {
    setDeletedIds((prev) => {
      const nextSet = new Set(prev);
      nextSet.add(id);
      return nextSet;
    });
    const next = loadCustomDrafts().filter((d) => d.id !== id);
    saveCustomDrafts(next);
    setSavedDrafts(next);
  }, []);

  return {
    savedDrafts,
    mergedDrafts,
    customVehicles,
    allVehicles,
    upsertDraft,
    deleteDraft,
  };
}
