'use client';

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { ProjectFase, VolvoModel } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { uploadVehicleMedia } from '@/lib/supabase';
import { useLanguage } from '@/i18n/LanguageContext';
import { AuthRequiredModalPrompt } from './AuthRequiredModalPrompt';

export interface ProjectInitialVehicle {
  kenteken: string;
  model: VolvoModel;
  handelsbenaming?: string;
  bouwjaar?: number;
}

interface ReportProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialVehicle?: ProjectInitialVehicle | null;
}

const PROJECT_FASEN: ProjectFase[] = [
  'Demontage & inspectie',
  'Plaatwerk & spuitwerk',
  'Technisch herstel (motor / bak / onderstel)',
  'Elektronica & interieur',
  'Wachten op onderdelen',
  'Opbouwen & afstellen',
  'Bijna klaar voor APK-keuring',
];

export function ReportProjectModal({
  isOpen,
  onClose,
  onSuccess,
  initialVehicle,
}: ReportProjectModalProps) {
  const { lang, tr, tVal } = useLanguage();
  const currentYear = new Date().getFullYear();

  const [kentekenInput, setKentekenInput] = useState('');
  const [model, setModel] = useState<VolvoModel>('850');
  const [handelsbenaming, setHandelsbenaming] = useState<string>('');
  const [bouwjaar, setBouwjaar] = useState<number | undefined>(undefined);

  const [fase, setFase] = useState<ProjectFase>('Technisch herstel (motor / bak / onderstel)');
  const [streefjaarInput, setStreefjaarInput] = useState<string>('');
  const [gemeldDoor, setGemeldDoor] = useState<string>('');
  const [toelichting, setToelichting] = useState<string>('');
  const [projectFotoUrl, setProjectFotoUrl] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const [isLookingUpRdw, setIsLookingUpRdw] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [apkValidBlocked, setApkValidBlocked] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const current = VolvoStore.getCurrentUser();
    setGemeldDoor(current?.naam || '');
    setFase('Technisch herstel (motor / bak / onderstel)');
    setStreefjaarInput('');
    setToelichting('');
    setProjectFotoUrl('');
    setUploadedFileName(null);
    setFormError(null);
    setLookupMessage(null);
    setApkValidBlocked(false);
    setSuccess(false);

    if (initialVehicle) {
      setKentekenInput(initialVehicle.kenteken);
      setModel(initialVehicle.model);
      setHandelsbenaming(initialVehicle.handelsbenaming || '');
      setBouwjaar(initialVehicle.bouwjaar);

      const existing = VolvoStore.getProjectRecord(initialVehicle.kenteken);
      if (existing) {
        setFase(existing.fase);
        setStreefjaarInput(existing.streefjaar ? String(existing.streefjaar) : '');
        setToelichting(existing.toelichting || '');
        if (!current?.naam && existing.gemeldDoor) {
          setGemeldDoor(existing.gemeldDoor);
        }
      }
    } else {
      setKentekenInput('');
      setModel('850');
      setHandelsbenaming('');
      setBouwjaar(undefined);
    }
  }, [isOpen, initialVehicle]);

  if (!isOpen) return null;

  const activeCurrentUser = VolvoStore.getCurrentUser();
  if (!activeCurrentUser) {
    return <AuthRequiredModalPrompt onClose={onClose} />;
  }

  const cleanPlate = cleanKenteken(kentekenInput);
  const isPlateLocked = Boolean(initialVehicle);
  const isCurrentOwner = VolvoStore.isCurrentCarOwner(cleanPlate);

  const handleRdwCheck = async () => {
    if (cleanPlate.length < 4) {
      setFormError(
        tr('Voer een geldig Nederlands kenteken in.', 'Please enter a valid Dutch license plate.')
      );
      return;
    }

    setFormError(null);
    setApkValidBlocked(false);
    setIsLookingUpRdw(true);
    setLookupMessage(null);

    const local = VolvoStore.getCar(cleanPlate);
    if (local) {
      setModel(local.model);
      setHandelsbenaming(local.rdwGegevens.handelsbenaming || local.uitvoering);
      setBouwjaar(local.bouwjaar);
      if (local.apkIsGeldig) {
        setApkValidBlocked(true);
        setFormError(
          tr(
            `Deze Volvo (${local.kenteken}) heeft momenteel een geldige APK en staat al als rijdend in het register.`,
            `This Volvo (${local.kenteken}) currently has a valid MOT and is already listed as roadworthy.`
          )
        );
      } else {
        setLookupMessage(
          `${tr('Gevonden (zonder APK)', 'Found (no MOT)')}: Volvo ${local.model} ${local.uitvoering} (${local.bouwjaar})`
        );
      }
      setIsLookingUpRdw(false);
      return;
    }

    try {
      const res = await fetch(`/api/rdw/${cleanPlate}`);
      const data = await res.json();
      if (res.ok && data.car) {
        setModel(data.car.model);
        setHandelsbenaming(data.car.rdwGegevens?.handelsbenaming || data.car.uitvoering);
        setBouwjaar(data.car.bouwjaar);
        if (data.car.apkIsGeldig) {
          setApkValidBlocked(true);
          setFormError(
            tr(
              `Deze Volvo (${data.car.kenteken}) heeft momenteel een geldige APK en staat al als rijdend in het register.`,
              `This Volvo (${data.car.kenteken}) currently has a valid MOT and is already listed as roadworthy.`
            )
          );
        } else {
          setLookupMessage(
            `RDW (${tr('zonder APK', 'no MOT')}): Volvo ${data.car.model} ${data.car.uitvoering} (${data.car.bouwjaar})`
          );
        }
      } else {
        setLookupMessage(
          tr(
            'Niet gevonden in RDW — selecteer het model hieronder handmatig.',
            'Not found in RDW — please select the model manually below.'
          )
        );
      }
    } catch {
      setLookupMessage(
        tr(
          'Kon RDW niet bereiken — selecteer het model handmatig.',
          'Could not reach RDW — please select the model manually.'
        )
      );
    } finally {
      setIsLookingUpRdw(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadedFileName(file.name);
    try {
      const res = await uploadVehicleMedia(file, cleanPlate || 'projectauto');
      if (res.url) {
        setProjectFotoUrl(res.url);
      }
    } catch {
      // ignore
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cleanPlate.length < 4 || cleanPlate.length > 8) {
      setFormError(
        tr('Voer een geldig Nederlands kenteken in.', 'Please enter a valid Dutch license plate.')
      );
      return;
    }
    if (apkValidBlocked) {
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    const parsedStreefjaar = streefjaarInput.trim() ? parseInt(streefjaarInput.trim(), 10) : undefined;
    const todayFormatted = new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'nl-NL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    VolvoStore.reportProject({
      kenteken: formatKenteken(cleanPlate),
      model,
      handelsbenaming: handelsbenaming || `VOLVO ${model}`,
      bouwjaar,
      fase,
      streefjaar:
        parsedStreefjaar && !Number.isNaN(parsedStreefjaar) ? parsedStreefjaar : undefined,
      toelichting,
      jaar: currentYear,
      datum: todayFormatted,
      gemeldDoor: gemeldDoor.trim() || tr('Deelnemer', 'Contributor'),
      projectFotoUrl: projectFotoUrl || undefined,
    });

    setSuccess(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSuccess(false);
      onSuccess?.();
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 overflow-y-auto">
      <div className="bg-neutral-950 border border-neutral-800 w-full max-w-lg flex flex-col text-neutral-100 my-8">
        {/* Header */}
        <div className="p-6 border-b border-neutral-800 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Overlevingsregister · Zonder APK', 'Survival Register · No MOT')}
            </div>
            <h3 className="text-xl font-light tracking-tight text-white">
              {tr('Aanmelden als projectauto', 'Register as project car')}
            </h3>
            <p className="text-xs text-neutral-400">
              {tr(
                'Geef aan dat aan deze geschorste Volvo zonder APK wordt gewerkt om hem weer op de weg te krijgen.',
                'Indicate that this SORN / non-MOT Volvo is being worked on to return it to the road.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-neutral-500 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {success ? (
            <div className="py-10 text-center space-y-2 border border-neutral-800 p-6">
              <div className="text-base text-white">
                {formatKenteken(cleanPlate)}{' '}
                {tr('geregistreerd als projectauto', 'registered as project car')}
              </div>
              <p className="text-xs text-neutral-400">
                {tr(
                  'Deze Volvo staat nu gemarkeerd als project in herstel in het Overlevingsregister.',
                  'This Volvo is now marked as an active restoration project in the Survival Register.'
                )}
              </p>
            </div>
          ) : (
            <>
              {isCurrentOwner && (
                <div className="border border-emerald-800/60 bg-emerald-950/20 px-3.5 py-2.5 rounded-sm text-xs text-emerald-300">
                  {tr(
                    'Als geregistreerde huidige eigenaar wordt jouw projectstatus direct gevalideerd.',
                    'As the registered current owner, your project status is verified immediately.'
                  )}
                </div>
              )}

              {isPlateLocked && initialVehicle ? (
                <div className="border border-neutral-800 p-3.5 flex items-center gap-3">
                  <KentekenBadge kenteken={initialVehicle.kenteken} size="sm" />
                  <div className="text-xs">
                    <div className="text-white">
                      {initialVehicle.handelsbenaming || `Volvo ${initialVehicle.model}`}
                    </div>
                    <div className="text-neutral-500">
                      Volvo {initialVehicle.model}
                      {initialVehicle.bouwjaar ? ` · ${initialVehicle.bouwjaar}` : ''} ·{' '}
                      {tr('Zonder geldige APK', 'No valid MOT')}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">
                      {tr('Kenteken (zonder geldige APK)', 'License plate (without valid MOT)')}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={kentekenInput}
                        onChange={(e) => {
                          setKentekenInput(e.target.value.toUpperCase());
                          if (formError) setFormError(null);
                          if (apkValidBlocked) setApkValidBlocked(false);
                        }}
                        placeholder={tr('Bijv. TJ-FN-04', 'E.g. TJ-FN-04')}
                        className="flex-1 bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white font-mono uppercase focus:outline-none"
                        required
                      />
                      <button
                        type="button"
                        onClick={handleRdwCheck}
                        disabled={isLookingUpRdw || cleanPlate.length < 4}
                        className="border border-neutral-800 hover:border-neutral-600 text-xs text-neutral-200 px-4 py-2 rounded-sm disabled:opacity-40 transition-colors"
                      >
                        {isLookingUpRdw
                          ? tr('Controleren...', 'Checking...')
                          : tr('RDW check', 'RDW check')}
                      </button>
                    </div>
                  </div>

                  {lookupMessage && (
                    <p className="text-xs text-neutral-400 border-l border-neutral-700 pl-3">
                      {lookupMessage}
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">Model</label>
                    <select
                      value={model}
                      onChange={(e) => setModel(e.target.value as VolvoModel)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      <option value="850">Volvo 850</option>
                      <option value="S70">Volvo S70</option>
                      <option value="V70">Volvo V70</option>
                      <option value="C70">Volvo C70</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs text-neutral-400">
                    {tr('Huidige projectfase', 'Current project stage')}
                  </label>
                  <select
                    value={fase}
                    onChange={(e) => setFase(e.target.value as ProjectFase)}
                    className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {PROJECT_FASEN.map((f) => (
                      <option key={f} value={f}>
                        {tVal(f)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-neutral-400">
                    {tr('Streefjaar APK', 'Target MOT year')}
                  </label>
                  <input
                    type="number"
                    min={currentYear}
                    max={currentYear + 10}
                    value={streefjaarInput}
                    onChange={(e) => setStreefjaarInput(e.target.value)}
                    placeholder={String(currentYear + 1)}
                    className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-neutral-400">
                  {tr('Gemeld door', 'Reported by')}
                </label>
                <input
                  type="text"
                  value={gemeldDoor}
                  onChange={(e) => setGemeldDoor(e.target.value)}
                  placeholder={tr('Eigenaar of specialist', 'Owner or specialist')}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-neutral-400">
                  {tr(
                    'Toelichting op de werkzaamheden (optioneel)',
                    'Notes on restoration work (optional)'
                  )}
                </label>
                <textarea
                  rows={2}
                  value={toelichting}
                  onChange={(e) => setToelichting(e.target.value)}
                  placeholder={tr(
                    'Bijv. motorrevisie, laswerk of opbouw voor herkeuring...',
                    'E.g. engine rebuild, welding, or reassembly for MOT...'
                  )}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-neutral-400">
                  {tr('Foto van het project (optioneel)', 'Project photo (optional)')}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="block w-full text-xs text-neutral-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-sm file:border file:border-neutral-800 file:text-xs file:bg-neutral-900 file:text-neutral-200 hover:file:border-neutral-600 cursor-pointer"
                />
                {isUploading && (
                  <p className="text-[11px] text-neutral-500">
                    {tr('Foto verwerken...', 'Processing photo...')}
                  </p>
                )}
                {!isUploading && uploadedFileName && projectFotoUrl && (
                  <p className="text-[11px] text-neutral-400">
                    {tr('Geselecteerd', 'Selected')}: {uploadedFileName}
                  </p>
                )}
              </div>

              {formError && (
                <div className="text-xs text-rose-400 border border-rose-900/60 bg-rose-950/20 px-3 py-2">
                  {formError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs text-neutral-400 hover:text-white transition-colors"
                >
                  {tr('Annuleren', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploading || apkValidBlocked}
                  className="bg-white hover:bg-neutral-200 disabled:opacity-40 text-neutral-950 font-medium px-5 py-2 rounded-sm text-xs transition-colors"
                >
                  {isSubmitting
                    ? tr('Opslaan...', 'Saving...')
                    : tr('Opslaan als projectauto', 'Save as project car')}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
