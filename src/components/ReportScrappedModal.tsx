'use client';

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { SloopReden, VolvoModel } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { formatPublicAuthorName } from '@/utils/privacy';
import { uploadVehicleMedia } from '@/lib/supabase';
import { useLanguage } from '@/i18n/LanguageContext';
import { AuthRequiredModalPrompt } from './AuthRequiredModalPrompt';

export interface ScrappedInitialVehicle {
  kenteken: string;
  model: VolvoModel;
  handelsbenaming?: string;
  bouwjaar?: number;
  apkIsGeldig: boolean;
}

interface ReportScrappedModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialVehicle?: ScrappedInitialVehicle | null;
}

const SLOOP_REDENEN: SloopReden[] = [
  'Gedemonteerd / donorauto',
  'Total loss na schade',
  'Gesloopt (roest / technisch)',
  'Geëxporteerd in onderdelen',
  'Overig',
];

export function ReportScrappedModal({
  isOpen,
  onClose,
  onSuccess,
  initialVehicle,
}: ReportScrappedModalProps) {
  const { lang, tr, tVal } = useLanguage();
  const [currentYear, setCurrentYear] = useState<number>(2026);

  const [kentekenInput, setKentekenInput] = useState('');
  const [model, setModel] = useState<VolvoModel>('850');
  const [handelsbenaming, setHandelsbenaming] = useState<string>('');
  const [bouwjaar, setBouwjaar] = useState<number | undefined>(undefined);
  const [wasApkGeldig, setWasApkGeldig] = useState<boolean>(false);

  const [reden, setReden] = useState<SloopReden>('Gedemonteerd / donorauto');
  const [jaar, setJaar] = useState<number>(2026);
  const [gemeldDoor, setGemeldDoor] = useState<string>('');
  const [toelichting, setToelichting] = useState<string>('');
  const [bewijsFotoUrl, setBewijsFotoUrl] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const [isLookingUpRdw, setIsLookingUpRdw] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  const [projectLockError, setProjectLockError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const realYear = new Date().getFullYear();
    setCurrentYear(realYear);

    const current = VolvoStore.getCurrentUser();
    setGemeldDoor(current?.naam || '');
    setReden('Gedemonteerd / donorauto');
    setJaar(realYear);
    setToelichting('');
    setBewijsFotoUrl('');
    setUploadedFileName(null);
    setFormError(null);
    setLookupMessage(null);
    setProjectLockError(null);
    setSuccess(false);

    if (initialVehicle) {
      setKentekenInput(initialVehicle.kenteken);
      setModel(initialVehicle.model);
      setHandelsbenaming(initialVehicle.handelsbenaming || '');
      setBouwjaar(initialVehicle.bouwjaar);
      setWasApkGeldig(initialVehicle.apkIsGeldig);

      const scrapCheck = VolvoStore.canReportScrapped(
        initialVehicle.kenteken,
        initialVehicle.apkIsGeldig
      );
      if (!scrapCheck.allowed) {
        if (scrapCheck.reason === 'project' && scrapCheck.project) {
          setProjectLockError(
            tr(
              `Deze Volvo (${initialVehicle.kenteken}) staat geregistreerd als actief project door ${formatPublicAuthorName(scrapCheck.project.gemeldDoor)}. Alleen de eigenaar die de auto op projectstatus heeft gezet kan deze auto eventueel alsnog als gesloopt afmelden.`,
              `This Volvo (${initialVehicle.kenteken}) is registered as an active restoration project by ${formatPublicAuthorName(scrapCheck.project.gemeldDoor)}. Only the project owner can report this car as scrapped.`
            )
          );
        } else if (scrapCheck.reason === 'apk_geldig') {
          setProjectLockError(
            tr(
              `Deze Volvo (${initialVehicle.kenteken}) heeft volgens de RDW een geldige APK. Alleen de geregistreerde huidige eigenaar kan een auto met geldige APK als gesloopt of gedemonteerd afmelden.`,
              `This Volvo (${initialVehicle.kenteken}) currently has a valid MOT according to RDW. Only the registered current owner can report a car with a valid MOT as scrapped.`
            )
          );
        }
      }
    } else {
      setKentekenInput('');
      setModel('850');
      setHandelsbenaming('');
      setBouwjaar(undefined);
      setWasApkGeldig(false);
    }
  }, [isOpen, initialVehicle, tr]);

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
    setProjectLockError(null);
    setIsLookingUpRdw(true);
    setLookupMessage(null);

    const scrapCheck = VolvoStore.canReportScrapped(cleanPlate);
    if (!scrapCheck.allowed && scrapCheck.project) {
      setProjectLockError(
        tr(
          `Deze Volvo (${formatKenteken(cleanPlate)}) staat geregistreerd als actief project door ${formatPublicAuthorName(scrapCheck.project.gemeldDoor)}. Alleen de eigenaar die de auto op projectstatus heeft gezet kan deze auto eventueel alsnog als gesloopt afmelden.`,
          `This Volvo (${formatKenteken(cleanPlate)}) is registered as an active restoration project by ${formatPublicAuthorName(scrapCheck.project.gemeldDoor)}. Only the project owner can report this car as scrapped.`
        )
      );
      setIsLookingUpRdw(false);
      return;
    }

    const local = VolvoStore.getCar(cleanPlate);
    if (local) {
      setModel(local.model);
      setHandelsbenaming(local.rdwGegevens.handelsbenaming || local.uitvoering);
      setBouwjaar(local.bouwjaar);
      setWasApkGeldig(local.apkIsGeldig);
      const localCheck = VolvoStore.canReportScrapped(cleanPlate, local.apkIsGeldig);
      if (!localCheck.allowed && localCheck.reason === 'apk_geldig') {
        setProjectLockError(
          tr(
            `Deze Volvo (${formatKenteken(cleanPlate)}) heeft volgens de RDW een geldige APK. Alleen de geregistreerde huidige eigenaar kan een auto met geldige APK als gesloopt of gedemonteerd afmelden.`,
            `This Volvo (${formatKenteken(cleanPlate)}) currently has a valid MOT according to RDW. Only the registered current owner can report a car with a valid MOT as scrapped.`
          )
        );
      }
      setLookupMessage(
        `${tr('Gevonden', 'Found')}: Volvo ${local.model} ${local.uitvoering} (${local.bouwjaar})`
      );
      setIsLookingUpRdw(false);
      return;
    }

    try {
      const res = await fetch(`/api/rdw/${cleanPlate}`);
      const data = await res.json();
      if (res.ok && data.car) {
        const apkValid = Boolean(data.car.apkIsGeldig);
        setModel(data.car.model);
        setHandelsbenaming(data.car.rdwGegevens?.handelsbenaming || data.car.uitvoering);
        setBouwjaar(data.car.bouwjaar);
        setWasApkGeldig(apkValid);
        const rdwCheck = VolvoStore.canReportScrapped(cleanPlate, apkValid);
        if (!rdwCheck.allowed && rdwCheck.reason === 'apk_geldig') {
          setProjectLockError(
            tr(
              `Deze Volvo (${formatKenteken(cleanPlate)}) heeft volgens de RDW een geldige APK. Alleen de geregistreerde huidige eigenaar kan een auto met geldige APK als gesloopt of gedemonteerd afmelden.`,
              `This Volvo (${formatKenteken(cleanPlate)}) currently has a valid MOT according to RDW. Only the registered current owner can report a car with a valid MOT as scrapped.`
            )
          );
        }
        setLookupMessage(
          `RDW: Volvo ${data.car.model} ${data.car.uitvoering} (${data.car.bouwjaar})`
        );
      } else if (res.status === 422 && data?.error) {
        setProjectLockError(data.error);
      } else {
        setLookupMessage(
          tr(
            'Niet meer actief in RDW — controleer het model hieronder handmatig.',
            'No longer active in RDW — please select the model manually below.'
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
      const res = await uploadVehicleMedia(file, cleanPlate || 'sloopmelding');
      if (res.url) {
        setBewijsFotoUrl(res.url);
      }
    } catch {
      // ignore
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cleanPlate.length < 4 || cleanPlate.length > 8) {
      setFormError(
        tr('Voer een geldig Nederlands kenteken in.', 'Please enter a valid Dutch license plate.')
      );
      return;
    }

    setIsSubmitting(true);

    // Controleer live RDW-platform én APK-status wanneer een kenteken wordt opgegeven dat nog niet lokaal bekend is
    let resolvedApkValid = wasApkGeldig;
    if (!isPlateLocked && !VolvoStore.getCar(cleanPlate)) {
      try {
        const res = await fetch(`/api/rdw/${cleanPlate}`);
        const data = await res.json().catch(() => ({}));
        if (res.status === 422 && data?.error) {
          setProjectLockError(data.error);
          setIsSubmitting(false);
          return;
        }
        if (res.ok && data?.car) {
          resolvedApkValid = Boolean(data.car.apkIsGeldig);
          setWasApkGeldig(resolvedApkValid);
        }
      } catch {
        // ignore network fallback
      }
    }

    const scrapCheck = VolvoStore.canReportScrapped(cleanPlate, resolvedApkValid);
    if (!scrapCheck.allowed) {
      if (scrapCheck.reason === 'project' && scrapCheck.project) {
        setProjectLockError(
          tr(
            `Deze Volvo (${formatKenteken(cleanPlate)}) staat geregistreerd als actief project door ${formatPublicAuthorName(scrapCheck.project.gemeldDoor)}. Alleen de eigenaar die de auto op projectstatus heeft gezet kan deze auto eventueel alsnog als gesloopt afmelden.`,
            `This Volvo (${formatKenteken(cleanPlate)}) is registered as an active restoration project by ${formatPublicAuthorName(scrapCheck.project.gemeldDoor)}. Only the project owner can report this car as scrapped.`
          )
        );
      } else {
        setProjectLockError(
          tr(
            `Deze Volvo (${formatKenteken(cleanPlate)}) heeft volgens de RDW een geldige APK. Alleen de geregistreerde huidige eigenaar kan een auto met geldige APK als gesloopt of gedemonteerd afmelden.`,
            `This Volvo (${formatKenteken(cleanPlate)}) currently has a valid MOT according to RDW. Only the registered current owner can report a car with a valid MOT as scrapped.`
          )
        );
      }
      setIsSubmitting(false);
      return;
    }

    setFormError(null);
    setProjectLockError(null);

    const todayFormatted = new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'nl-NL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    VolvoStore.reportScrapped({
      kenteken: formatKenteken(cleanPlate),
      model,
      handelsbenaming: handelsbenaming || `VOLVO ${model}`,
      bouwjaar,
      wasApkGeldig: resolvedApkValid,
      reden,
      toelichting,
      jaar,
      datum: todayFormatted,
      gemeldDoor: gemeldDoor.trim() || tr('Deelnemer', 'Contributor'),
      bewijsFotoUrl: bewijsFotoUrl || undefined,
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
              {tr('Overlevingsregister', 'Survival Register')}
            </div>
            <h3 className="text-xl font-light tracking-tight text-white">
              {tr('Auto als gesloopt melden', 'Report car as scrapped')}
            </h3>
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
                {tr('afgestreept als gesloopt', 'deducted as scrapped')}
              </div>
              <p className="text-xs text-neutral-400">
                {tr(
                  'Deze Volvo verschijnt niet meer in het Overlevingsregister.',
                  'This Volvo will no longer appear in the Survival Register.'
                )}
              </p>
            </div>
          ) : (
            <>
              {isCurrentOwner && (
                <div className="border border-emerald-800/60 bg-emerald-950/20 px-3.5 py-2.5 rounded-sm text-xs text-emerald-300">
                  {tr(
                    'Als geregistreerde huidige eigenaar wordt jouw sloopafmelding direct gevalideerd.',
                    'As the registered current owner, your scrapping report is verified immediately.'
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
                      {initialVehicle.bouwjaar ? ` · ${initialVehicle.bouwjaar}` : ''}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">
                      {tr('Kenteken', 'License plate')}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={kentekenInput}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase();
                          setKentekenInput(val);
                          if (formError) setFormError(null);
                          if (projectLockError) setProjectLockError(null);
                          const cleanVal = cleanKenteken(val);
                          if (cleanVal.length >= 4) {
                            const check = VolvoStore.canReportScrapped(cleanVal);
                            if (!check.allowed && check.project) {
                              setProjectLockError(
                                tr(
                                  `Deze Volvo (${formatKenteken(cleanVal)}) staat geregistreerd als actief project door ${formatPublicAuthorName(check.project.gemeldDoor)}. Alleen de eigenaar die de auto op projectstatus heeft gezet kan deze auto eventueel alsnog als gesloopt afmelden.`,
                                  `This Volvo (${formatKenteken(cleanVal)}) is registered as an active restoration project by ${formatPublicAuthorName(check.project.gemeldDoor)}. Only the project owner can report this car as scrapped.`
                                )
                              );
                            }
                          }
                        }}
                        placeholder={tr('Bijv. XB-JD-69', 'E.g. XB-JD-69')}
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

                  <div className="grid grid-cols-2 gap-3">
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
                    <div className="space-y-1.5">
                      <label className="block text-xs text-neutral-400">
                        {tr('Laatste RDW APK', 'Last RDW MOT')}
                      </label>
                      <select
                        value={wasApkGeldig ? 'ja' : 'nee'}
                        onChange={(e) => setWasApkGeldig(e.target.value === 'ja')}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                      >
                        <option value="nee">
                          {tr('Geen APK / Geschorst', 'No MOT / SORN')}
                        </option>
                        <option value="ja">
                          {tr('Had nog geldige APK', 'Still had valid MOT')}
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs text-neutral-400">{tr('Reden', 'Reason')}</label>
                  <select
                    value={reden}
                    onChange={(e) => setReden(e.target.value as SloopReden)}
                    className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                  >
                    {SLOOP_REDENEN.map((r) => (
                      <option key={r} value={r}>
                        {tVal(r)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-neutral-400">{tr('Jaar', 'Year')}</label>
                  <input
                    type="number"
                    min={1992}
                    max={currentYear + 1}
                    value={jaar}
                    onChange={(e) => setJaar(parseInt(e.target.value, 10) || currentYear)}
                    className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                    required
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
                  placeholder={tr('Naam of specialist', 'Name or specialist')}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-neutral-400">
                  {tr('Toelichting (optioneel)', 'Notes (optional)')}
                </label>
                <textarea
                  rows={2}
                  value={toelichting}
                  onChange={(e) => setToelichting(e.target.value)}
                  placeholder={tr('Korte toelichting...', 'Brief explanation...')}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-neutral-400">
                  {tr('Bewijsfoto (optioneel)', 'Proof photo (optional)')}
                </label>
                <label className="block px-3.5 py-2.5 border border-dashed border-neutral-800 hover:border-neutral-600 cursor-pointer text-xs text-neutral-400 hover:text-white transition-colors">
                  <span>
                    {isUploading
                      ? tr('Foto verwerken...', 'Processing photo...')
                      : uploadedFileName
                      ? `${tr('Toegevoegd', 'Added')}: ${uploadedFileName}`
                      : tr('Klik om foto toe te voegen', 'Click to add photo')}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {projectLockError && (
                <div className="text-xs text-amber-300 border border-amber-800/70 bg-amber-950/25 p-3.5 space-y-1">
                  <div className="font-medium text-amber-200">
                    {tr('🔒 Projectauto beveiligd', '🔒 Project car protected')}
                  </div>
                  <p className="leading-relaxed">{projectLockError}</p>
                </div>
              )}

              {formError && <p className="text-xs text-rose-300">{formError}</p>}

              <div className="pt-4 border-t border-neutral-800 flex items-center justify-end gap-3 text-xs">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-neutral-400 hover:text-white transition-colors"
                >
                  {tr('Annuleren', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploading || Boolean(projectLockError)}
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-5 py-2.5 rounded-sm transition-colors disabled:opacity-40"
                >
                  {isSubmitting
                    ? tr('Verwerken...', 'Saving...')
                    : tr('Afstrepen uit register', 'Deduct from register')}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
