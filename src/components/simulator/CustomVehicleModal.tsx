'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Copy, Pencil, Plus, Trash2, Wrench, X } from 'lucide-react';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { Drivetrain, VehicleWithBrand } from '@/types/vehicle';
import type {
  AspirationType,
  BrakeSystemType,
  TireClass,
  VehicleSegment,
} from '@/lib/physics/core';
import {
  createBlankCustomDraft,
  vehicleToCustomDraft,
  type CustomVehicleDraft,
} from '@/lib/custom-vehicles';

interface CustomVehicleModalProps {
  open: boolean;
  onClose: () => void;
  catalogVehicles: VehicleWithBrand[];
  savedDrafts: CustomVehicleDraft[];
  initialEditDraft?: CustomVehicleDraft | null;
  dict: Dictionary['simulator']['customVehicle'];
  powerUnit?: string;
  onSave: (draft: CustomVehicleDraft) => void;
  onDelete: (id: string) => void;
}

const SEGMENTS: VehicleSegment[] = [
  'hatchback',
  'sedan',
  'wagon',
  'suv',
  'coupe',
  'supercar',
];

const DRIVETRAINS: Drivetrain[] = ['FWD', 'RWD', 'AWD'];
const ASPIRATIONS: AspirationType[] = ['na', 'turbo_hybrid', 'electric'];
const TIRE_CLASSES: TireClass[] = ['standard', 'uhp', 'semi_slick'];
const BRAKE_TYPES: BrakeSystemType[] = ['steel', 'ccb'];

export function CustomVehicleModal({
  open,
  onClose,
  catalogVehicles,
  savedDrafts,
  initialEditDraft,
  dict,
  powerUnit = 'HP',
  onSave,
  onDelete,
}: CustomVehicleModalProps) {
  const [draft, setDraft] = useState<CustomVehicleDraft>(() =>
    initialEditDraft ? { ...initialEditDraft } : createBlankCustomDraft()
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialEditDraft) {
      setDraft({ ...initialEditDraft });
      setIsEditingExisting(true);
    } else {
      setDraft(createBlankCustomDraft());
      setIsEditingExisting(false);
    }
    setShowAdvanced(false);
    setConfirmingDelete(false);
  }, [open, initialEditDraft]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCloneCatalog = (slug: string) => {
    if (!slug) return;
    const found = catalogVehicles.find((v) => v.slug === slug);
    if (!found) return;
    setDraft(vehicleToCustomDraft(found, dict.copySuffix));
    setIsEditingExisting(false);
  };

  const handleStartBlank = () => {
    setDraft(createBlankCustomDraft());
    setIsEditingExisting(false);
  };

  const handleSelectSavedForEdit = (item: CustomVehicleDraft) => {
    setDraft({ ...item });
    setIsEditingExisting(true);
    setConfirmingDelete(false);
    if (
      item.cd !== undefined ||
      item.frontalAreaM2 !== undefined ||
      item.redlineRpm !== undefined ||
      item.gearCount !== undefined ||
      item.finalDrive !== undefined
    ) {
      setShowAdvanced(true);
    }
  };

  const parseOptionalNumber = (raw: string): number | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed.replace(',', '.'));
    return Number.isFinite(n) ? n : undefined;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned: CustomVehicleDraft = {
      ...draft,
      name: draft.name.trim() || dict.defaultName,
    };
    onSave(cleaned);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={dict.modalTitle}
      onClick={onClose}
    >
      <div
        className="animate-telemetry-in flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-silver/20 bg-anthracite shadow-[0_24px_64px_rgba(0,0,0,0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-silver/15 bg-carbon/85 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-racing" />
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-white">
              {isEditingExisting ? dict.editTitle : dict.modalTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={dict.cancel}
            className="flex h-7 w-7 items-center justify-center rounded border border-silver/20 bg-anthracite text-silver transition-colors hover:border-silver/40 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          onSubmit={handleSubmit}
          className="gallery-scrollbar flex-1 space-y-4 overflow-y-auto p-5"
        >
          {/* Quick Start: Clone Existing Vehicle or Start Blank */}
          <div className="flex flex-col gap-2 rounded-lg border border-silver/15 bg-carbon/60 p-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
              <Copy className="h-3.5 w-3.5 text-sky-400" />
              <span>{dict.cloneLabel}</span>
            </div>

            <div className="relative flex-1">
              <select
                value=""
                onChange={(e) => handleCloneCatalog(e.target.value)}
                className="w-full appearance-none rounded-md border border-silver/20 bg-anthracite py-1.5 pl-2.5 pr-8 text-xs text-white focus:border-racing focus:outline-none"
              >
                <option value="" disabled>
                  {dict.clonePlaceholder}
                </option>
                {catalogVehicles.map((v) => (
                  <option key={v.id} value={v.slug} className="bg-carbon">
                    {v.brand.name} {v.model} {v.trim} ({v.horsepower} {powerUnit})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-silver" />
            </div>

            <button
              type="button"
              onClick={handleStartBlank}
              className="inline-flex shrink-0 items-center justify-center gap-1 rounded-md border border-silver/20 bg-anthracite px-2.5 py-1.5 font-mono text-[10px] font-medium text-silver transition-colors hover:border-silver/40 hover:text-white"
            >
              <Plus className="h-3 w-3" />
              {dict.blankPreset}
            </button>
          </div>

          {/* Saved Custom Vehicles Strip (Quick Edit / Delete) */}
          {savedDrafts.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-silver">
                {dict.savedGroup} ({savedDrafts.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {savedDrafts.map((item) => {
                  const active = isEditingExisting && item.id === draft.id;
                  return (
                    <div
                      key={item.id}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] ${
                        active
                          ? 'border-racing bg-racing/15 text-white'
                          : 'border-silver/15 bg-carbon/70 text-silver'
                      }`}
                    >
                      <span className="max-w-[160px] truncate font-medium text-white">
                        {item.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectSavedForEdit(item)}
                        title={dict.editAction}
                        className="rounded p-0.5 text-silver transition-colors hover:text-white"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(item.id);
                          if (draft.id === item.id) handleStartBlank();
                        }}
                        title={dict.deleteAction}
                        className="rounded p-0.5 text-silver transition-colors hover:text-racing"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Core Vehicle Fields */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Name */}
            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-silver">
                {dict.fields.name}
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder={dict.fields.namePlaceholder}
                className="w-full rounded-md border border-silver/20 bg-carbon px-3 py-2 text-sm text-white placeholder:text-silver/45 focus:border-racing focus:outline-none"
              />
            </div>

            {/* Segment */}
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-silver">
                {dict.fields.segment}
              </label>
              <select
                value={draft.segment}
                onChange={(e) =>
                  setDraft({ ...draft, segment: e.target.value as VehicleSegment })
                }
                className="w-full rounded-md border border-silver/20 bg-carbon px-3 py-2 text-xs font-medium text-white focus:border-racing focus:outline-none"
              >
                {SEGMENTS.map((seg) => (
                  <option key={seg} value={seg} className="bg-carbon">
                    {dict.segments[seg]}
                  </option>
                ))}
              </select>
            </div>

            {/* Drivetrain */}
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-silver">
                {dict.fields.drivetrain}
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-md border border-silver/20 bg-carbon p-1">
                {DRIVETRAINS.map((dt) => (
                  <button
                    key={dt}
                    type="button"
                    onClick={() => setDraft({ ...draft, drivetrain: dt })}
                    className={`rounded py-1 font-mono text-xs font-semibold transition-colors ${
                      draft.drivetrain === dt
                        ? 'bg-racing text-white'
                        : 'text-silver hover:text-white'
                    }`}
                  >
                    {dt}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspiration */}
            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-silver">
                {dict.fields.engineType}
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-md border border-silver/20 bg-carbon p-1">
                {ASPIRATIONS.map((asp) => (
                  <button
                    key={asp}
                    type="button"
                    onClick={() => setDraft({ ...draft, aspiration: asp })}
                    className={`rounded py-1.5 font-mono text-[11px] font-medium transition-colors ${
                      draft.aspiration === asp
                        ? 'bg-racing text-white'
                        : 'text-silver hover:text-white'
                    }`}
                  >
                    {dict.aspirations[asp]}
                  </button>
                ))}
              </div>
            </div>

            {/* Power / Torque / Weight */}
            <div className="grid grid-cols-3 gap-2.5 sm:col-span-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-silver">
                  {dict.fields.power}
                </label>
                <input
                  type="number"
                  min={60}
                  max={2500}
                  required
                  value={draft.horsepower}
                  onChange={(e) =>
                    setDraft({ ...draft, horsepower: Number(e.target.value) })
                  }
                  className="telemetry-num w-full rounded-md border border-silver/20 bg-carbon px-2.5 py-2 font-mono text-sm text-white focus:border-racing focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-silver">
                  {dict.fields.torque}
                </label>
                <input
                  type="number"
                  min={80}
                  max={3000}
                  required
                  value={draft.torqueNm}
                  onChange={(e) =>
                    setDraft({ ...draft, torqueNm: Number(e.target.value) })
                  }
                  className="telemetry-num w-full rounded-md border border-silver/20 bg-carbon px-2.5 py-2 font-mono text-sm text-white focus:border-racing focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-silver">
                  {dict.fields.weight}
                </label>
                <input
                  type="number"
                  min={750}
                  max={3500}
                  required
                  value={draft.weightKg}
                  onChange={(e) =>
                    setDraft({ ...draft, weightKg: Number(e.target.value) })
                  }
                  className="telemetry-num w-full rounded-md border border-silver/20 bg-carbon px-2.5 py-2 font-mono text-sm text-white focus:border-racing focus:outline-none"
                />
              </div>
            </div>

            {/* Tire Class */}
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-silver">
                {dict.fields.tireClass}
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-md border border-silver/20 bg-carbon p-1">
                {TIRE_CLASSES.map((tc) => (
                  <button
                    key={tc}
                    type="button"
                    onClick={() => setDraft({ ...draft, tireClass: tc })}
                    className={`rounded py-1 font-mono text-[10.5px] font-medium transition-colors ${
                      draft.tireClass === tc
                        ? 'bg-racing text-white'
                        : 'text-silver hover:text-white'
                    }`}
                  >
                    {dict.tires[tc]}
                  </button>
                ))}
              </div>
            </div>

            {/* Brake Type */}
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-silver">
                {dict.fields.brakeType}
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-md border border-silver/20 bg-carbon p-1">
                {BRAKE_TYPES.map((bt) => (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => setDraft({ ...draft, brakeType: bt })}
                    className={`rounded py-1 font-mono text-[10.5px] font-medium transition-colors ${
                      draft.brakeType === bt
                        ? 'bg-racing text-white'
                        : 'text-silver hover:text-white'
                    }`}
                  >
                    {dict.brakes[bt]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Collapsible Advanced Section */}
          <div className="rounded-lg border border-silver/15 bg-carbon/50">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 font-mono text-[11px] font-medium text-silver transition-colors hover:text-white"
            >
              <span>{dict.advancedToggle}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  showAdvanced ? 'rotate-180 text-white' : ''
                }`}
              />
            </button>

            {showAdvanced && (
              <div className="grid grid-cols-2 gap-2.5 border-t border-silver/15 p-3.5 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-silver">
                    Cd
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0.18}
                    max={0.6}
                    placeholder={dict.autoPlaceholder}
                    value={draft.cd ?? ''}
                    onChange={(e) =>
                      setDraft({ ...draft, cd: parseOptionalNumber(e.target.value) })
                    }
                    className="telemetry-num w-full rounded border border-silver/20 bg-anthracite px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-silver/45 focus:border-racing focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-silver">
                    {dict.fields.frontalArea}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={1.6}
                    max={3.2}
                    placeholder={dict.autoPlaceholder}
                    value={draft.frontalAreaM2 ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        frontalAreaM2: parseOptionalNumber(e.target.value),
                      })
                    }
                    className="telemetry-num w-full rounded border border-silver/20 bg-anthracite px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-silver/45 focus:border-racing focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-silver">
                    {dict.fields.redline}
                  </label>
                  <input
                    type="number"
                    step="100"
                    min={4500}
                    max={18000}
                    placeholder={dict.autoPlaceholder}
                    value={draft.redlineRpm ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        redlineRpm: parseOptionalNumber(e.target.value),
                      })
                    }
                    className="telemetry-num w-full rounded border border-silver/20 bg-anthracite px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-silver/45 focus:border-racing focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-silver">
                    {dict.fields.gears}
                  </label>
                  <input
                    type="number"
                    step="1"
                    min={1}
                    max={9}
                    placeholder={dict.autoPlaceholder}
                    value={draft.gearCount ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        gearCount: parseOptionalNumber(e.target.value),
                      })
                    }
                    className="telemetry-num w-full rounded border border-silver/20 bg-anthracite px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-silver/45 focus:border-racing focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-silver">
                    {dict.fields.finalDrive}
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min={2.0}
                    max={12.0}
                    placeholder={dict.autoPlaceholder}
                    value={draft.finalDrive ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        finalDrive: parseOptionalNumber(e.target.value),
                      })
                    }
                    className="telemetry-num w-full rounded border border-silver/20 bg-anthracite px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-silver/45 focus:border-racing focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-silver/15 pt-3.5">
            <div className="flex items-center gap-2">
              {isEditingExisting &&
                (confirmingDelete ? (
                  <div className="inline-flex flex-wrap items-center gap-2 rounded-md border border-racing/50 bg-racing/10 px-2.5 py-1.5">
                    <span className="font-mono text-[11px] font-medium text-white">
                      {dict.confirmDelete}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingDelete(false);
                        onDelete(draft.id);
                        onClose();
                      }}
                      className="rounded bg-racing px-2.5 py-1 font-mono text-[10.5px] font-semibold text-white transition-colors hover:bg-racing-hover"
                    >
                      {dict.confirmYes}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="rounded border border-silver/20 bg-carbon px-2 py-1 font-mono text-[10.5px] text-silver transition-colors hover:text-white"
                    >
                      {dict.cancel}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-racing/45 bg-racing/10 px-3 py-2 font-mono text-xs font-medium text-red-400 transition-colors hover:bg-racing hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {dict.deleteVehicle}
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-silver/20 bg-carbon px-4 py-2 font-mono text-xs font-medium text-silver transition-colors hover:border-silver/40 hover:text-white"
              >
                {dict.cancel}
              </button>
              <button
                type="submit"
                className="rounded-md border border-racing bg-racing px-4 py-2 font-mono text-xs font-semibold text-white shadow-[0_0_16px_rgba(220,38,38,0.28)] transition-colors hover:bg-racing-hover"
              >
                {isEditingExisting ? dict.updateAction : dict.saveAction}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
