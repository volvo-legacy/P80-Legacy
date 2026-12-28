'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import {
  Aandrijving,
  MotorType,
  OwnerSlotType,
  RdwColor,
  SpecialeEditie,
  TransmissieType,
  VehicleSpecsDraft,
  VolvoCar,
  VolvoModel,
} from '@/types/volvo';
import { ClaimSlotPreset } from '@/utils/ownerSlots';
import {
  P80_COLORS,
  RDW_KLEUREN,
  getP80ColorByCode,
  getP80ColorsForVehicle,
} from '@/data/p80Colors';
import { useLanguage } from '@/i18n/LanguageContext';
import { AuthRequiredModalPrompt } from './AuthRequiredModalPrompt';

interface ClaimVolvoModalProps {
  kenteken: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialPreset?: ClaimSlotPreset | null;
  initialCar?: VolvoCar | null;
  mode?: 'claim' | 'verify_only';
}

const FILTER_COLOR_OPTIONS: { value: RdwColor; nl: string; en: string }[] = [
  { value: 'GRIJS', nl: 'Grijs', en: 'Grey' },
  { value: 'BLAUW', nl: 'Blauw', en: 'Blue' },
  { value: 'ZWART', nl: 'Zwart', en: 'Black' },
  { value: 'GROEN', nl: 'Groen', en: 'Green' },
  { value: 'ROOD', nl: 'Rood', en: 'Red' },
  { value: 'WIT', nl: 'Wit', en: 'White' },
  { value: 'GEEL', nl: 'Geel', en: 'Yellow' },
  { value: 'BRUIN', nl: 'Bruin', en: 'Brown' },
  { value: 'BEIGE', nl: 'Beige', en: 'Beige' },
  { value: 'PAARS', nl: 'Paars', en: 'Purple' },
  { value: 'ORANJE', nl: 'Oranje', en: 'Orange' },
  { value: 'SAFFRAAN', nl: 'Saffraan', en: 'Saffron' },
];

function normalizeBodyOption(raw?: string): VehicleSpecsDraft['carrosserie'] {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('sedan')) return 'Sedan';
  if (lower.includes('coup')) return 'Coupé';
  if (lower.includes('cabrio') || lower.includes('convert')) return 'Cabriolet';
  return 'Stationwagen';
}

export function ClaimVolvoModal({
  kenteken,
  isOpen,
  onClose,
  onSuccess,
  initialPreset,
  initialCar,
  mode = 'claim',
}: ClaimVolvoModalProps) {
  const { lang, tr, tVal } = useLanguage();
  const [step, setStep] = useState<1 | 2>(mode === 'verify_only' ? 2 : 1);

  // Stap 1: Eigendomsclaim
  const [naam, setNaam] = useState('');
  const [periode, setPeriode] = useState('2018 - heden');
  const [isHuidig, setIsHuidig] = useState(true);
  const [slotType, setSlotType] = useState<OwnerSlotType>('huidig');
  const [bewijsOmschrijving, setBewijsOmschrijving] = useState('');
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [rdwAnchorDates, setRdwAnchorDates] = useState<{
    eersteTenaamNL: string;
    huidigeTenaam: string;
    bouwjaar: number;
  }>({ eersteTenaamNL: '', huidigeTenaam: '', bouwjaar: 1996 });

  // Stap 2: Losse Voertuig-Check
  const [specModel, setSpecModel] = useState<VolvoModel>('850');
  const [specCarrosserie, setSpecCarrosserie] =
    useState<VehicleSpecsDraft['carrosserie']>('Stationwagen');
  const [specBouwjaar, setSpecBouwjaar] = useState<number>(1996);
  const [specUitvoering, setSpecUitvoering] = useState<string>('');
  const [specEditie, setSpecEditie] = useState<SpecialeEditie>('Classic');
  const [specMotor, setSpecMotor] = useState<string>('');
  const [specMotorcode, setSpecMotorcode] = useState<string>('');
  const [specMotorType, setSpecMotorType] = useState<MotorType>('Atmosferisch');
  const [specVermogenPk, setSpecVermogenPk] = useState<string>('');
  const [specCilinderinhoud, setSpecCilinderinhoud] = useState<string>('');
  const [specAantalCilinders, setSpecAantalCilinders] = useState<number>(5);
  const [specBrandstof, setSpecBrandstof] = useState<string>('Benzine');
  const [specTransmissie, setSpecTransmissie] =
    useState<TransmissieType>('Handgeschakeld (5-bak)');
  const [specAandrijving, setSpecAandrijving] = useState<Aandrijving>('FWD');

  const [colorMode, setColorMode] = useState<'keep' | 'oem' | 'custom'>('keep');
  const [selectedColorCode, setSelectedColorCode] = useState<string>('');
  const [customKleurNaam, setCustomKleurNaam] = useState<string>('');
  const [customRdwKleur, setCustomRdwKleur] = useState<RdwColor>('GRIJS');

  const [currentColorLabel, setCurrentColorLabel] = useState<string>('RDW-kleur');
  const [currentColorHex, setCurrentColorHex] = useState<string>('#94a3b8');
  const [currentRdwKleur, setCurrentRdwKleur] = useState<string>('');

  const [specsConfirmed, setSpecsConfirmed] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const sortedP80Colors = useMemo(
    () => [...P80_COLORS].sort((a, b) => a.code.localeCompare(b.code)),
    []
  );

  const matchingP80Colors = useMemo(() => {
    const filterKey = currentRdwKleur || customRdwKleur;
    if (!filterKey) return [];
    return [
      ...getP80ColorsForVehicle(filterKey, specModel, specBouwjaar, specEditie),
    ].sort((a, b) => a.code.localeCompare(b.code));
  }, [currentRdwKleur, customRdwKleur, specModel, specBouwjaar, specEditie]);

  const matchingCodeSet = useMemo(
    () => new Set(matchingP80Colors.map((c) => c.code)),
    [matchingP80Colors]
  );

  useEffect(() => {
    if (!isOpen) return;
    setSuccess(false);
    setSpecsConfirmed(false);
    setStep(mode === 'verify_only' ? 2 : 1);
    setBewijsOmschrijving('');
    setStep1Error(null);

    const current = VolvoStore.getCurrentUser();
    setNaam(current?.naam || '');

    let car = VolvoStore.getCar(kenteken);
    if (!car && initialCar) {
      VolvoStore.saveCar(initialCar);
      car = initialCar;
    }
    if (car) {
      setSpecModel(car.model);
      setRdwAnchorDates({
        eersteTenaamNL:
          car.rdwGegevens.datumEersteTenaamstellingInNL &&
          car.rdwGegevens.datumEersteTenaamstellingInNL !== 'Onbekend'
            ? car.rdwGegevens.datumEersteTenaamstellingInNL
            : car.rdwGegevens.datumEersteToelating !== 'Onbekend'
            ? car.rdwGegevens.datumEersteToelating
            : String(car.bouwjaar),
        huidigeTenaam:
          car.rdwGegevens.datumTenaamstelling &&
          car.rdwGegevens.datumTenaamstelling !== 'Onbekend'
            ? car.rdwGegevens.datumTenaamstelling
            : '',
        bouwjaar: car.bouwjaar,
      });
      setSpecCarrosserie(
        car.model === 'S70'
          ? 'Sedan'
          : car.model === 'C70' && !car.rdwGegevens.inrichting.toLowerCase().includes('cabrio')
          ? normalizeBodyOption(car.rdwGegevens.inrichting || 'Coupé')
          : normalizeBodyOption(car.rdwGegevens.inrichting)
      );
      setSpecBouwjaar(car.bouwjaar);
      setSpecUitvoering(car.uitvoering);
      setSpecEditie(car.specialeEditie || 'Classic');
      setSpecMotor(car.motor);
      setSpecMotorcode(car.motorcode || '');
      setSpecMotorType(car.motorType);
      setSpecVermogenPk(
        car.rdwGegevens.vermogenPk > 0 ? String(car.rdwGegevens.vermogenPk) : ''
      );
      const ccMatch = car.rdwGegevens.cilinderinhoud.match(/\d+/);
      setSpecCilinderinhoud(ccMatch ? ccMatch[0] : '');
      setSpecAantalCilinders(car.rdwGegevens.aantalCilinders || 5);
      setSpecBrandstof(car.brandstof || 'Benzine');
      setSpecTransmissie(car.transmissie);
      setSpecAandrijving(car.aandrijving);

      setCurrentColorLabel(car.kleur || 'RDW');
      setCurrentColorHex(car.kleurcode || '#94a3b8');
      const rdwStr = car.rdwKleur ? String(car.rdwKleur).toUpperCase() : '';
      setCurrentRdwKleur(rdwStr);
      const cleanedCustomDraft = (car.kleur || '').replace(/\s*·\s*custom$/i, '').trim();
      setCustomKleurNaam(cleanedCustomDraft);
      setCustomRdwKleur(
        rdwStr && rdwStr in RDW_KLEUREN ? (rdwStr as RdwColor) : 'GRIJS'
      );

      if (car.p80KleurCode) {
        setColorMode('oem');
        setSelectedColorCode(car.p80KleurCode);
      } else if (car.specsGeverifieerdDoorEigenaar && (car.kleur || '').toLowerCase().includes('custom')) {
        setColorMode('custom');
        setSelectedColorCode('');
      } else {
        setColorMode('keep');
        setSelectedColorCode('');
      }
    }

    if (initialPreset) {
      setPeriode(initialPreset.periode);
      setIsHuidig(initialPreset.isHuidig);
      setSlotType(initialPreset.slotType);
    } else {
      const curStart =
        car?.rdwGegevens.datumTenaamstelling && car.rdwGegevens.datumTenaamstelling !== 'Onbekend'
          ? car.rdwGegevens.datumTenaamstelling
          : String(car?.bouwjaar || 2018);
      setPeriode(`${curStart} - ${lang === 'en' ? 'present' : 'heden'}`);
      setIsHuidig(true);
      setSlotType('huidig');
    }
  }, [isOpen, initialPreset, kenteken, mode, lang]);

  if (!isOpen) return null;

  const activeCurrentUser = VolvoStore.getCurrentUser();
  if (!activeCurrentUser) {
    return <AuthRequiredModalPrompt onClose={onClose} />;
  }

  const activeColorPreview =
    colorMode === 'oem' && selectedColorCode
      ? getP80ColorByCode(selectedColorCode)?.hex || currentColorHex
      : colorMode === 'custom'
      ? RDW_KLEUREN[customRdwKleur]?.representativeHex || currentColorHex
      : currentColorHex;

  const buildSpecsDraft = (): VehicleSpecsDraft => {
    const parsedPk = parseInt(specVermogenPk, 10);
    const parsedCc = parseInt(specCilinderinhoud, 10);
    return {
      model: specModel,
      carrosserie: specCarrosserie,
      bouwjaar: Number(specBouwjaar) || 1996,
      uitvoering: specUitvoering.trim(),
      specialeEditie: specEditie,
      motor: specMotor.trim(),
      motorcode: specMotorcode.trim() || undefined,
      motorType: specMotorType,
      vermogenPk: !Number.isNaN(parsedPk) && parsedPk > 0 ? parsedPk : undefined,
      cilinderinhoudCc: !Number.isNaN(parsedCc) && parsedCc > 0 ? parsedCc : undefined,
      aantalCilinders: specAantalCilinders > 0 ? specAantalCilinders : 5,
      brandstof: specBrandstof.trim() || 'Benzine',
      transmissie: specTransmissie,
      aandrijving: specAandrijving,
      colorMode,
      p80KleurCode: colorMode === 'oem' ? selectedColorCode || undefined : undefined,
      customKleurNaam: colorMode === 'custom' ? customKleurNaam.trim() || undefined : undefined,
      customRdwKleur: colorMode === 'custom' ? customRdwKleur : undefined,
    };
  };

  const suggestPeriodForSlot = (targetSlot: OwnerSlotType): string => {
    const presentWord = lang === 'en' ? 'present' : 'heden';
    if (targetSlot === 'huidig') {
      const start = rdwAnchorDates.huidigeTenaam || rdwAnchorDates.eersteTenaamNL || String(rdwAnchorDates.bouwjaar);
      return `${start} - ${presentWord}`;
    }
    if (targetSlot === 'eerste_nl') {
      const start = rdwAnchorDates.eersteTenaamNL || String(rdwAnchorDates.bouwjaar);
      const end = rdwAnchorDates.bouwjaar + 4;
      return `${start} - ${end}`;
    }
    return `${rdwAnchorDates.bouwjaar + 4} - ${rdwAnchorDates.bouwjaar + 8}`;
  };

  const handleSelectSlotType = (val: OwnerSlotType) => {
    setSlotType(val);
    setIsHuidig(val === 'huidig');
    setPeriode(suggestPeriodForSlot(val));
    setStep1Error(null);
  };

  const handleNextToSpecsCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const hasPresentWord = /\b(heden|present|nu)\b/i.test(periode);
    const isSingleOwnerCar =
      Boolean(rdwAnchorDates.huidigeTenaam) &&
      rdwAnchorDates.huidigeTenaam === rdwAnchorDates.eersteTenaamNL;

    if (slotType !== 'huidig' && !isSingleOwnerCar && hasPresentWord) {
      setStep1Error(
        tr(
          "Je hebt 'heden' ingevuld bij een voormalige periode. Rijd je deze Volvo nu nog? Kies hierboven dan 'Huidige eigenaar', of vul het eindjaar in waarop je de auto hebt verkocht.",
          "You entered 'present' for a former period. Do you currently own this Volvo? Select 'Current owner' above, or enter the end year when you sold it."
        )
      );
      return;
    }
    setStep1Error(null);
    setStep(2);
  };

  const handleFinalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!specsConfirmed) return;
    setIsSubmitting(true);

    if (!VolvoStore.getCar(kenteken) && initialCar) {
      VolvoStore.saveCar({ ...initialCar, isRdwRegisterOnly: false });
    }

    const draft = buildSpecsDraft();

    if (mode === 'verify_only') {
      const current = VolvoStore.getCurrentUser();
      VolvoStore.updateCarSpecs(
        kenteken,
        draft,
        current?.naam || naam || tr('Eigenaar', 'Owner'),
        true
      );
    } else {
      VolvoStore.claimVolvo({
        kenteken,
        naam: naam || tr('Anonieme eigenaar', 'Anonymous owner'),
        periode,
        isHuidig,
        slotType,
        bewijsOmschrijving: bewijsOmschrijving.trim() || undefined,
        specsDraft: draft,
      });
    }

    setSuccess(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSuccess(false);
      onSuccess();
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 overflow-y-auto">
      <div className="bg-neutral-950 border border-neutral-800 w-full max-w-2xl flex flex-col text-neutral-100 my-8 max-h-[92vh]">
        {/* Header */}
        <div className="p-6 border-b border-neutral-800 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {mode === 'verify_only'
                ? `${tr('Voertuig-check', 'Vehicle Check')} · ${kenteken}`
                : `${tr('Bezitsperiode vastleggen', 'Ownership period')} · ${tr(
                    `Stap ${step} van 2`,
                    `Step ${step} of 2`
                  )} · ${kenteken}`}
            </div>
            <h3 className="text-xl font-light tracking-tight text-white">
              {mode === 'verify_only'
                ? tr(
                    'Voertuiggegevens controleren & bevestigen',
                    'Verify & confirm vehicle specifications'
                  )
                : step === 1
                ? tr('Meld je als eigenaar', 'Register as owner')
                : tr(
                    'Voertuig-check: gegevens bevestigen of aanpassen',
                    'Vehicle Check: confirm or adjust specifications'
                  )}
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

        <div className="p-6 overflow-y-auto">
          {success ? (
            <div className="py-10 text-center space-y-2 border border-neutral-800 p-6">
              <div className="text-base text-white">
                {mode === 'verify_only'
                  ? tr('Voertuiggegevens bijgewerkt', 'Vehicle specifications updated')
                  : tr(
                      'Bezitsperiode & voertuig-check opgeslagen',
                      'Ownership period & vehicle check saved'
                    )}
              </div>
              <p className="text-xs text-neutral-400">
                {tr(
                  'De bevestigde specificaties zijn direct zichtbaar op de autopagina en in het Overlevingsregister.',
                  'Your confirmed specifications are immediately active on the car page and in the Survival Register.'
                )}
              </p>
            </div>
          ) : step === 1 ? (
            <form onSubmit={handleNextToSpecsCheck} className="space-y-5">
              <div className="space-y-2">
                <label className="block text-xs text-neutral-400">
                  {tr('Jouw rol bij deze Volvo', 'Your ownership role')}
                </label>
                <div
                  className="grid grid-cols-1 sm:grid-cols-3 border border-neutral-800 rounded-sm overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-neutral-800"
                  role="group"
                  aria-label={tr('Tijdslot', 'Time slot')}
                >
                  {(
                    [
                      {
                        id: 'huidig' as const,
                        label: tr('Huidige eigenaar', 'Current owner'),
                      },
                      {
                        id: 'tussenliggend' as const,
                        label: tr('Voormalige eigenaar', 'Former owner'),
                      },
                      {
                        id: 'eerste_nl' as const,
                        label: tr('1e Eigenaar (NL)', '1st Owner (NL)'),
                      },
                    ]
                  ).map((opt) => {
                    const active = slotType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectSlotType(opt.id)}
                        className={`px-3.5 py-2.5 text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-neutral-950 font-medium'
                            : 'bg-neutral-950 text-neutral-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs text-neutral-400">
                    {tr('Naam eigenaar', 'Owner name')}
                  </label>
                  <input
                    type="text"
                    value={naam}
                    onChange={(e) => setNaam(e.target.value)}
                    placeholder={tr('Bijv. Robin de Wit', 'E.g. Robin de Wit')}
                    className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2.5 text-sm text-white focus:outline-none transition-colors"
                    autoFocus
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-neutral-400">
                    {tr('Bezitsperiode', 'Ownership period')}
                  </label>
                  <input
                    type="text"
                    value={periode}
                    onChange={(e) => {
                      setPeriode(e.target.value);
                      if (step1Error) setStep1Error(null);
                    }}
                    placeholder={
                      slotType === 'huidig'
                        ? tr('Bijv. 14-04-2021 - heden', 'E.g. 14-04-2021 - present')
                        : tr('Bijv. 2008 - 2016', 'E.g. 2008 - 2016')
                    }
                    className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2.5 text-sm text-white focus:outline-none transition-colors"
                    required
                  />
                </div>
              </div>

              {step1Error && (
                <div className="border border-amber-800 bg-amber-950/40 p-3.5 rounded-sm space-y-2.5 text-xs text-amber-200">
                  <p className="leading-relaxed">{step1Error}</p>
                  <button
                    type="button"
                    onClick={() => handleSelectSlotType('huidig')}
                    className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-3.5 py-1.5 rounded-sm transition-colors cursor-pointer"
                  >
                    {tr('Zet op Huidige eigenaar', 'Switch to Current owner')}
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs text-neutral-400">
                  {tr('Toelichting of herinnering (optioneel)', 'Notes or memory (optional)')}
                </label>
                <textarea
                  rows={2}
                  value={bewijsOmschrijving}
                  onChange={(e) => setBewijsOmschrijving(e.target.value)}
                  placeholder={tr(
                    'Bijv. Gekocht bij dealer, onderhoudshistorie aanwezig...',
                    'E.g. Bought from specialist, service history included...'
                  )}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none transition-colors"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 text-xs border-t border-neutral-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-neutral-400 hover:text-white transition-colors"
                >
                  {tr('Annuleren', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-5 py-2.5 rounded-sm transition-colors"
                >
                  {tr('Volgende: Voertuig-check →', 'Next: Vehicle Check →')}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleFinalSubmit} className="space-y-6">
              <div className="border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-xs text-neutral-300 leading-relaxed">
                {tr(
                  'Controleer hieronder de voertuiggegevens die uit de RDW-data zijn afgeleid. Klopt alles, vink de bevestiging onderaan aan. Wijkt er iets af (bijv. uitvoering, versnellingsbak, vermogen of lakcode), pas het direct aan.',
                  'Review the vehicle specifications derived from RDW data below. If everything is accurate, tick the confirmation box at the bottom. If anything differs (such as trim, gearbox, power or paint code), adjust it right here.'
                )}
              </div>

              {/* 1. Model, Carrosserie & Bouwjaar */}
              <div className="space-y-3">
                <div className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  {tr(
                    '1 · Model, carrosserie & bouwjaar',
                    '1 · Model, body style & build year'
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">Model</label>
                    <select
                      value={specModel}
                      onChange={(e) => setSpecModel(e.target.value as VolvoModel)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      <option value="850">Volvo 850</option>
                      <option value="S70">Volvo S70</option>
                      <option value="V70">Volvo V70</option>
                      <option value="C70">Volvo C70</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Carrosserie', 'Body style')}
                    </label>
                    <select
                      value={specCarrosserie}
                      onChange={(e) =>
                        setSpecCarrosserie(e.target.value as VehicleSpecsDraft['carrosserie'])
                      }
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      <option value="Stationwagen">
                        {tr('Stationwagen (Estate)', 'Estate / Wagon')}
                      </option>
                      <option value="Sedan">{tr('Sedan', 'Saloon / Sedan')}</option>
                      <option value="Coupé">Coupé</option>
                      <option value="Cabriolet">{tr('Cabriolet', 'Convertible')}</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Bouwjaar', 'Build year')}
                    </label>
                    <input
                      type="number"
                      min={1991}
                      max={2006}
                      value={specBouwjaar}
                      onChange={(e) => setSpecBouwjaar(parseInt(e.target.value, 10) || 1996)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none tabular-nums"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Uitvoering (achter modelnaam)', 'Trim (after model name)')}
                    </label>
                    <input
                      type="text"
                      value={specUitvoering}
                      onChange={(e) => setSpecUitvoering(e.target.value)}
                      placeholder={tr(
                        'Bijv. 2.3 R Sedan, T-5R Estate, 2.5 20V GLT',
                        'E.g. 2.3 R Saloon, T-5R Estate, 2.5 20V GLT'
                      )}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Speciale editie', 'Special edition')}
                    </label>
                    <select
                      value={specEditie}
                      onChange={(e) => setSpecEditie(e.target.value as SpecialeEditie)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      <option value="Classic">{tr('Standaard / Classic', 'Standard / Classic')}</option>
                      <option value="T5">T5 / T-5</option>
                      <option value="T-5R">T-5R</option>
                      <option value="R">R (850 R / S70 R / V70 R)</option>
                      <option value="AWD / Cross Country">AWD / Cross Country (XC)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 2. Motor, Transmissie & Aandrijving */}
              <div className="space-y-3 pt-2 border-t border-neutral-900">
                <div className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  {tr(
                    '2 · Motor, versnellingsbak & aandrijving',
                    '2 · Engine, gearbox & drivetrain'
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Motoromschrijving', 'Engine description')}
                    </label>
                    <input
                      type="text"
                      value={specMotor}
                      onChange={(e) => setSpecMotor(e.target.value)}
                      placeholder="2.3 B5234T4 5-cilinder Turbo (250 pk)"
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Motorcode (optioneel)', 'Engine code (optional)')}
                    </label>
                    <input
                      type="text"
                      value={specMotorcode}
                      onChange={(e) => setSpecMotorcode(e.target.value.toUpperCase())}
                      placeholder="B5234T4"
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white font-mono focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Motortype', 'Engine type')}
                    </label>
                    <select
                      value={specMotorType}
                      onChange={(e) => setSpecMotorType(e.target.value as MotorType)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      <option value="Atmosferisch">
                        {tr('Atmosferisch', 'Naturally aspirated')}
                      </option>
                      <option value="Turbo (LPT)">Turbo (LPT)</option>
                      <option value="Turbo (HPT)">Turbo (HPT)</option>
                      <option value="Diesel (TDI)">Diesel (TDI)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Cilinders', 'Cylinders')}
                    </label>
                    <select
                      value={specAantalCilinders}
                      onChange={(e) => setSpecAantalCilinders(Number(e.target.value) || 5)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      <option value={4}>4 {tr('cilinders', 'cylinders')}</option>
                      <option value={5}>5 {tr('cilinders', 'cylinders')}</option>
                      <option value={6}>6 {tr('cilinders', 'cylinders')}</option>
                      <option value={8}>8 {tr('cilinders (V8)', 'cylinders (V8)')}</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Vermogen (pk)', 'Power (hp)')}
                    </label>
                    <input
                      type="number"
                      min={90}
                      max={1500}
                      value={specVermogenPk}
                      onChange={(e) => setSpecVermogenPk(e.target.value)}
                      placeholder="240"
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none tabular-nums"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Inhoud (cc)', 'Displacement (cc)')}
                    </label>
                    <input
                      type="number"
                      min={1000}
                      max={8500}
                      value={specCilinderinhoud}
                      onChange={(e) => setSpecCilinderinhoud(e.target.value)}
                      placeholder="2319"
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none tabular-nums"
                    />
                  </div>

                  <div className="space-y-1 col-span-2 sm:col-span-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Brandstof', 'Fuel')}
                    </label>
                    <input
                      type="text"
                      value={specBrandstof}
                      onChange={(e) => setSpecBrandstof(e.target.value)}
                      placeholder={tr('Benzine / LPG / Diesel', 'Petrol / LPG / Diesel')}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Versnellingsbak', 'Transmission')}
                    </label>
                    <select
                      value={specTransmissie}
                      onChange={(e) => setSpecTransmissie(e.target.value as TransmissieType)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      <option value="Handgeschakeld (5-bak)">
                        {tr('Handgeschakeld (5-bak)', 'Manual (5-speed)')}
                      </option>
                      <option value="Handgeschakeld (6-bak)">
                        {tr('Handgeschakeld (6-bak)', 'Manual (6-speed)')}
                      </option>
                      <option value="Automaat (4-traps)">
                        {tr('Automaat (4-traps)', 'Automatic (4-speed)')}
                      </option>
                      <option value="Automaat (5-traps)">
                        {tr('Automaat (5-traps)', 'Automatic (5-speed)')}
                      </option>
                      <option value="Automaat (6-traps)">
                        {tr('Automaat (6-traps)', 'Automatic (6-speed)')}
                      </option>
                      <option value="Niet geregistreerd">
                        {tr('Niet geregistreerd', 'Not registered')}
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-400">
                      {tr('Aandrijving', 'Drivetrain')}
                    </label>
                    <select
                      value={specAandrijving}
                      onChange={(e) => setSpecAandrijving(e.target.value as Aandrijving)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      <option value="FWD">
                        {tr('Voorwielaandrijving (FWD)', 'Front-wheel drive (FWD)')}
                      </option>
                      <option value="AWD">
                        {tr('Vierwielaandrijving (AWD)', 'All-wheel drive (AWD)')}
                      </option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 3. Kleur & Lakcode */}
              <div className="space-y-3 pt-2 border-t border-neutral-900">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                    {tr('3 · Kleur & Volvo lakcode', '3 · Color & Volvo paint code')}
                  </span>
                  <span className="inline-flex items-center gap-2 text-xs text-neutral-400">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: activeColorPreview }}
                    />
                    <span>
                      {colorMode === 'oem' && selectedColorCode
                        ? `${selectedColorCode} — ${getP80ColorByCode(selectedColorCode)?.naam || ''}`
                        : colorMode === 'custom'
                        ? customKleurNaam || tr('Afwijkende kleur', 'Custom color')
                        : tVal(currentColorLabel)}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setColorMode('keep')}
                    className={`px-3 py-2 border rounded-sm text-left transition-colors ${
                      colorMode === 'keep'
                        ? 'border-white bg-neutral-900 text-white'
                        : 'border-neutral-800 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {tr('Huidige weergave behouden', 'Keep current display')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setColorMode('oem');
                      if (!selectedColorCode && matchingP80Colors[0]) {
                        setSelectedColorCode(matchingP80Colors[0].code);
                      }
                    }}
                    className={`px-3 py-2 border rounded-sm text-left transition-colors ${
                      colorMode === 'oem'
                        ? 'border-white bg-neutral-900 text-white'
                        : 'border-neutral-800 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {tr('Officiële Volvo lakcode', 'Official Volvo paint code')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorMode('custom')}
                    className={`px-3 py-2 border rounded-sm text-left transition-colors ${
                      colorMode === 'custom'
                        ? 'border-white bg-neutral-900 text-white'
                        : 'border-neutral-800 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {tr('Afwijkende / eigen kleur', 'Custom / respray color')}
                  </button>
                </div>

                {colorMode === 'oem' && (
                  <select
                    value={selectedColorCode}
                    onChange={(e) => setSelectedColorCode(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2.5 text-xs text-white focus:outline-none"
                    required
                  >
                    <option value="">
                      {tr(
                        'Kies 3-cijferige Volvo lakcode...',
                        'Select 3-digit Volvo paint code...'
                      )}
                    </option>
                    {matchingP80Colors.length > 0 && (
                      <optgroup
                        label={`${tr('Passend bij', 'Matching')} ${specModel} · ${specBouwjaar}${
                          currentRdwKleur ? ` · ${currentRdwKleur}` : ''
                        }`}
                      >
                        {matchingP80Colors.map((c) => (
                          <option key={`match-${c.code}`} value={c.code}>
                            {c.code} — {c.naam}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup
                      label={tr(
                        'Alle overige Volvo P80 lakcodes',
                        'All other Volvo P80 paint codes'
                      )}
                    >
                      {sortedP80Colors
                        .filter((c) => !matchingCodeSet.has(c.code))
                        .map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} — {c.naam}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                )}

                {colorMode === 'custom' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs text-neutral-400">
                        {tr('Kleurnaam op paspoort', 'Color name on passport')}
                      </label>
                      <input
                        type="text"
                        value={customKleurNaam}
                        onChange={(e) => setCustomKleurNaam(e.target.value)}
                        placeholder={tr(
                          'Bijv. Aubergine Pearl / Speciaallak',
                          'E.g. Aubergine Pearl / Custom paint'
                        )}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs text-neutral-400">
                        {tr('Kleurcategorie in register', 'Color category in register')}
                      </label>
                      <select
                        value={customRdwKleur}
                        onChange={(e) => setCustomRdwKleur(e.target.value as RdwColor)}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                      >
                        {FILTER_COLOR_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {lang === 'en' ? opt.en : opt.nl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Verplichte bevestigingsvink */}
              <label className="flex items-start gap-3 border border-neutral-800 bg-neutral-900/50 p-3.5 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={specsConfirmed}
                  onChange={(e) => setSpecsConfirmed(e.target.checked)}
                  className="mt-0.5 accent-white"
                  required
                />
                <span className="text-neutral-200 leading-relaxed">
                  {tr(
                    'Ik heb alle bovenstaande voertuiggegevens gecontroleerd en bevestig dat deze specificaties kloppen voor kenteken ',
                    'I have reviewed all vehicle details above and confirm that these specifications are accurate for license plate '
                  )}
                  <strong className="font-mono text-white">{kenteken}</strong>.
                </span>
              </label>

              <div className="pt-2 flex items-center justify-between gap-3 text-xs border-t border-neutral-800">
                {mode === 'claim' ? (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 text-neutral-400 hover:text-white transition-colors"
                  >
                    {tr('← Vorige stap', '← Previous step')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 text-neutral-400 hover:text-white transition-colors"
                  >
                    {tr('Annuleren', 'Cancel')}
                  </button>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || !specsConfirmed}
                  className="bg-white hover:bg-neutral-200 disabled:opacity-40 text-neutral-950 font-medium px-5 py-2.5 rounded-sm transition-colors"
                >
                  {isSubmitting
                    ? tr('Opslaan...', 'Saving...')
                    : mode === 'verify_only'
                    ? tr('Gegevens bevestigen & opslaan', 'Confirm & save specifications')
                    : tr(
                        'Gegevens bevestigen & periode opslaan',
                        'Confirm specs & save period'
                      )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
