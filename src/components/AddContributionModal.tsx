'use client';

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { OnderhoudRecord, ModificatieRecord, SchadeRecord, VolvoCar } from '@/types/volvo';
import { getSupabaseAccessToken, uploadVehicleMedia } from '@/lib/supabase';
import { useLanguage } from '@/i18n/LanguageContext';
import { AuthRequiredModalPrompt } from './AuthRequiredModalPrompt';

interface AddContributionModalProps {
  kenteken: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialCar?: VolvoCar | null;
}

type TabType = 'foto' | 'onderhoud' | 'modificatie' | 'schade' | 'verhaal';

export function AddContributionModal({
  kenteken,
  isOpen,
  onClose,
  onSuccess,
  initialCar,
}: AddContributionModalProps) {
  const { tr } = useLanguage();
  const [activeTab, setActiveTab] = useState<TabType>('foto');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [jaar, setJaar] = useState<number>(2026);
  const [datum, setDatum] = useState<string>('Vandaag');

  useEffect(() => {
    if (isOpen) {
      setJaar(new Date().getFullYear());
    }
  }, [isOpen]);

  // Foto (ondersteunt zowel enkele als meerdere foto's tegelijk)
  const [fotoTitel, setFotoTitel] = useState('');
  const [fotoOmschrijving, setFotoOmschrijving] = useState('');
  const [uploadedPhotos, setUploadedPhotos] = useState<{ name: string; url: string }[]>([]);
  const [showAltImport, setShowAltImport] = useState(false);
  const [altImportType, setAltImportType] = useState<'instagram' | 'url'>('instagram');
  const [externalFotoUrl, setExternalFotoUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [isImportingInstagram, setIsImportingInstagram] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleInstagramImport = async () => {
    const trimmed = instagramUrl.trim();
    if (!trimmed) return;
    setIsImportingInstagram(true);
    setUploadError(null);

    try {
      const accessToken = await getSupabaseAccessToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      const res = await fetch('/api/archive/instagram', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          instagramUrl: trimmed,
          kenteken,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        username?: string;
        shortcode?: string;
        error?: string;
      };

      if (!res.ok || !data.url) {
        setUploadError(
          data.error ||
            tr(
              'Kon geen openbare foto ophalen van deze Instagram-link.',
              'Could not import a public photo from this Instagram link.'
            )
        );
        return;
      }

      const label = data.username ? `Instagram @${data.username}` : `Instagram (${data.shortcode || 'post'})`;
      setUploadedPhotos((prev) => [...prev, { name: label, url: data.url! }].slice(0, 12));
      if (data.username && !fotoOmschrijving.trim()) {
        setFotoOmschrijving(`Via Instagram: @${data.username}`);
      }
      setInstagramUrl('');
      setExternalFotoUrl('');
    } catch {
      setUploadError(
        tr(
          'Netwerkfout bij het ophalen van Instagram.',
          'Network error while importing from Instagram.'
        )
      );
    } finally {
      setIsImportingInstagram(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList).slice(0, 10);
    setIsUploading(true);
    setUploadError(null);
    setExternalFotoUrl('');

    try {
      const results = await Promise.all(
        files.map(async (f) => {
          const res = await uploadVehicleMedia(f, kenteken);
          return { name: f.name, url: res.url, error: res.error };
        })
      );

      const valid = results.filter((r) => Boolean(r.url)).map((r) => ({ name: r.name, url: r.url }));
      if (valid.length > 0) {
        setUploadedPhotos((prev) => [...prev, ...valid].slice(0, 12));
      } else {
        setUploadError(
          results[0]?.error ||
            tr(
              'Kon afbeelding(en) niet verwerken. Kies JPG, PNG of WEBP bestanden.',
              'Could not process image(s). Please choose JPG, PNG or WEBP files.'
            )
        );
      }
    } catch {
      setUploadError(
        tr(
          'Fout bij uploaden van foto. Probeer het opnieuw.',
          'Error uploading photo. Please try again.'
        )
      );
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  // Onderhoud
  const [onderhoudKm, setOnderhoudKm] = useState<string>('245000');
  const [onderhoudOnderdeel, setOnderhoudOnderdeel] =
    useState<OnderhoudRecord['onderdeel']>('Distributieriem');
  const [onderhoudOmschrijving, setOnderhoudOmschrijving] = useState('');
  const [heeftFactuur, setHeeftFactuur] = useState(true);
  const [factuurRef, setFactuurRef] = useState('');

  // Modificatie
  const [modCategorie, setModCategorie] = useState<ModificatieRecord['categorie']>('Motor');
  const [modTitel, setModTitel] = useState('');
  const [modOmschrijving, setModOmschrijving] = useState('');

  // Schade
  const [schadeOmschrijving, setSchadeOmschrijving] = useState('');
  const [herstelstatus, setHerstelstatus] =
    useState<SchadeRecord['herstelstatus']>('Volledig hersteld');

  // Verhaal
  const [verhaalTitel, setVerhaalTitel] = useState('');
  const [verhaalTekst, setVerhaalTekst] = useState('');
  const [verhaalPeriode, setVerhaalPeriode] = useState('');

  if (!isOpen) return null;

  const activeCurrentUser = VolvoStore.getCurrentUser();
  if (!activeCurrentUser) {
    return <AuthRequiredModalPrompt onClose={onClose} />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    if (!VolvoStore.getCar(kenteken) && initialCar) {
      VolvoStore.saveCar({ ...initialCar, isRdwRegisterOnly: false });
    }

    const userProfile = VolvoStore.getUserProfile();
    const auteur = userProfile.naam || tr('Deelnemer', 'Contributor');

    try {
      if (activeTab === 'foto') {
        const urlsToSave =
          uploadedPhotos.length > 0
            ? uploadedPhotos.map((p) => p.url)
            : externalFotoUrl.trim()
            ? [externalFotoUrl.trim()]
            : [];

        if (urlsToSave.length === 0) {
          setIsSubmitting(false);
          return;
        }

        for (const url of urlsToSave) {
          VolvoStore.addPhotoContribution({
            kenteken,
            datum: datum.trim() || `${jaar}`,
            jaar: Number(jaar) || new Date().getFullYear(),
            titel: fotoTitel || tr('Archieffoto', 'Archive photo'),
            omschrijving: fotoOmschrijving || '',
            url,
            auteur,
          });
        }

        setFotoTitel('');
        setFotoOmschrijving('');
        setUploadedPhotos([]);
        setExternalFotoUrl('');
        setShowAltImport(false);
        setSuccessMessage(
          urlsToSave.length > 1
            ? tr(
                `${urlsToSave.length} foto's toegevoegd aan het archief.`,
                `${urlsToSave.length} photos added to the archive.`
              )
            : tr('Foto toegevoegd aan het archief.', 'Photo added to the archive.')
        );
      } else if (activeTab === 'onderhoud') {
        VolvoStore.addMaintenanceContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          kilometerstand: parseInt(onderhoudKm, 10) || 0,
          onderdeel: onderhoudOnderdeel,
          omschrijving: onderhoudOmschrijving,
          heeftFactuur,
          factuurReferentie:
            factuurRef || (heeftFactuur ? tr('Factuur aanwezig', 'Invoice available') : undefined),
          auteur,
        });
        setSuccessMessage(tr('Onderhoud opgeslagen.', 'Maintenance record saved.'));
      } else if (activeTab === 'modificatie') {
        VolvoStore.addModContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          categorie: modCategorie,
          titel: modTitel,
          omschrijving: modOmschrijving,
          auteur,
        });
        setSuccessMessage(tr('Modificatie opgeslagen.', 'Modification saved.'));
      } else if (activeTab === 'schade') {
        VolvoStore.addDamageContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          omschrijving: schadeOmschrijving,
          herstelstatus,
          auteur,
        });
        setSuccessMessage(tr('Schaderegistratie opgeslagen.', 'Damage record saved.'));
      } else if (activeTab === 'verhaal') {
        VolvoStore.addStoryContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          titel: verhaalTitel,
          tekst: verhaalTekst,
          periode: verhaalPeriode || `${jaar}`,
          auteur,
        });
        setSuccessMessage(tr('Verhaal toegevoegd aan het archief.', 'Story added to the archive.'));
      }

      setTimeout(() => {
        setIsSubmitting(false);
        setSuccessMessage(null);
        onSuccess();
        onClose();
      }, 1000);
    } catch {
      setIsSubmitting(false);
    }
  };

  const tabs: { id: TabType; label: string }[] = [
    { id: 'foto', label: tr('Foto', 'Photo') },
    { id: 'onderhoud', label: tr('Onderhoud', 'Maintenance') },
    { id: 'modificatie', label: tr('Modificatie', 'Modification') },
    { id: 'schade', label: tr('Schade', 'Damage') },
    { id: 'verhaal', label: tr('Verhaal', 'Story') },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 overflow-y-auto">
      <div className="bg-neutral-950 border border-neutral-800 w-full max-w-xl max-h-[90vh] overflow-y-auto flex flex-col text-neutral-100 my-8">
        {/* Header */}
        <div className="p-6 border-b border-neutral-800 flex items-start justify-between gap-4 sticky top-0 bg-neutral-950 z-10">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Archief', 'Archive')} · {kenteken}
            </div>
            <h3 className="text-xl font-light tracking-tight text-white">
              {tr('Bijdrage toevoegen', 'Add contribution')}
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

        {/* Categorie-tabs */}
        <div className="px-6 border-b border-neutral-800 flex gap-6 overflow-x-auto text-xs">
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSuccessMessage(null);
                }}
                className={`relative py-3.5 shrink-0 transition-colors ${
                  isSelected ? 'text-white' : 'text-neutral-500 hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {isSelected && <span className="absolute left-0 right-0 bottom-0 h-px bg-white" />}
              </button>
            );
          })}
        </div>

        {/* Formulier */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {successMessage ? (
            <div className="py-10 text-center space-y-2 border border-neutral-800 p-6">
              <div className="text-base text-white">{successMessage}</div>
              <p className="text-xs text-neutral-400">
                {tr('De pagina wordt bijgewerkt.', 'Updating page...')}
              </p>
            </div>
          ) : (
            <>
              {activeTab !== 'foto' && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">{tr('Jaartal', 'Year')}</label>
                    <input
                      type="number"
                      min={1970}
                      max={2035}
                      value={jaar}
                      onChange={(e) => setJaar(Number(e.target.value))}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">{tr('Datum', 'Date')}</label>
                    <input
                      type="text"
                      value={datum}
                      onChange={(e) => setDatum(e.target.value)}
                      placeholder={tr('Bijv. 14 april 1995', 'E.g. 14 April 1995')}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                      required
                    />
                  </div>
                </div>
              )}

              {activeTab === 'foto' && (
                <div className="space-y-5">
                  {/* 1. Primaire uploadzone (centraal & rustig) */}
                  <div className="space-y-2">
                    <div className="border border-dashed border-neutral-800 hover:border-neutral-500 bg-neutral-900/40 p-6 text-center transition-colors rounded-sm">
                      <input
                        type="file"
                        id="photo-upload-input"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <label htmlFor="photo-upload-input" className="cursor-pointer block space-y-2">
                        {isUploading ? (
                          <div className="py-2 space-y-1">
                            <span className="text-xs text-white font-medium">
                              {tr("Foto's verwerken & optimaliseren...", 'Optimizing photos...')}
                            </span>
                            <div className="text-[11px] text-neutral-500">
                              {tr('Locatiegegevens worden gewist en beelden geschaald', 'Stripping EXIF and optimizing size')}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1.5 py-1">
                            <div className="text-sm text-white font-medium">
                              {uploadedPhotos.length > 0
                                ? tr("Klik om nog meer foto's toe te voegen", 'Click to add more photos')
                                : tr("Kies één of meerdere foto's vanaf je apparaat", 'Select photos from your device')}
                            </div>
                            <div className="text-xs text-neutral-400">
                              {tr(
                                'Selecteer tot 10 foto’s tegelijk (JPG, PNG, WEBP) · Slepen mag ook',
                                'Select up to 10 photos at once · Or drag and drop'
                              )}
                            </div>
                          </div>
                        )}
                      </label>
                    </div>

                    {/* Geüploade fotootjes netjes in een compact raster */}
                    {uploadedPhotos.length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                        {uploadedPhotos.map((p, idx) => (
                          <div
                            key={`${p.url}-${idx}`}
                            className="relative aspect-[16/10] bg-neutral-900 border border-neutral-800 overflow-hidden rounded-sm group"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.url}
                              alt={p.name}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setUploadedPhotos((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute top-1 right-1 bg-black/80 hover:bg-black text-white p-1 rounded-sm cursor-pointer"
                              title={tr('Verwijder uit selectie', 'Remove')}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {uploadError && (
                      <p className="text-xs text-rose-300 border border-rose-900 bg-rose-950/40 p-2.5 rounded-sm">
                        {uploadError}
                      </p>
                    )}
                  </div>

                  {/* 2. Subtiele link voor alternatieve import (Instagram of weblink) */}
                  <div className="pt-1 border-t border-neutral-800/80">
                    {!showAltImport ? (
                      <button
                        type="button"
                        onClick={() => setShowAltImport(true)}
                        className="text-xs text-neutral-400 hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
                      >
                        {tr(
                          '🔗 Of importeer via Instagram / afbeeldingslink',
                          '🔗 Or import via Instagram / image URL'
                        )}
                      </button>
                    ) : (
                      <div className="space-y-3 bg-neutral-900/50 border border-neutral-800 p-3.5 rounded-sm">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setAltImportType('instagram')}
                              className={`pb-0.5 transition-colors cursor-pointer ${
                                altImportType === 'instagram'
                                  ? 'text-white border-b border-white font-medium'
                                  : 'text-neutral-500 hover:text-neutral-300'
                              }`}
                            >
                              Instagram post
                            </button>
                            <span className="text-neutral-700">·</span>
                            <button
                              type="button"
                              onClick={() => setAltImportType('url')}
                              className={`pb-0.5 transition-colors cursor-pointer ${
                                altImportType === 'url'
                                  ? 'text-white border-b border-white font-medium'
                                  : 'text-neutral-500 hover:text-neutral-300'
                              }`}
                            >
                              {tr('Weblink (URL)', 'Web URL')}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setShowAltImport(false);
                              setInstagramUrl('');
                              setExternalFotoUrl('');
                            }}
                            className="text-neutral-500 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {altImportType === 'instagram' ? (
                          <div className="flex gap-2">
                            <input
                              type="url"
                              value={instagramUrl}
                              onChange={(e) => {
                                setInstagramUrl(e.target.value);
                                if (uploadError) setUploadError(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && instagramUrl.trim()) {
                                  e.preventDefault();
                                  handleInstagramImport();
                                }
                              }}
                              placeholder="https://www.instagram.com/p/..."
                              className="flex-1 bg-neutral-950 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleInstagramImport}
                              disabled={isImportingInstagram || !instagramUrl.trim()}
                              className="px-3.5 py-2 rounded-sm border border-neutral-700 hover:border-white bg-white text-neutral-950 text-xs font-medium transition-colors disabled:opacity-40 shrink-0 cursor-pointer"
                            >
                              {isImportingInstagram ? tr('Laden...', 'Loading...') : tr('Ophalen', 'Fetch')}
                            </button>
                          </div>
                        ) : (
                          <input
                            type="url"
                            value={externalFotoUrl}
                            onChange={(e) => {
                              setExternalFotoUrl(e.target.value);
                              setUploadError(null);
                            }}
                            placeholder="https://voorbeeld.nl/volvo.jpg"
                            className="w-full bg-neutral-950 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none"
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {/* 3. Fotodetails (Jaartal & Optionele toelichting) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-neutral-800/80">
                    <div className="space-y-1.5 sm:col-span-1">
                      <label className="block text-xs text-neutral-400">
                        {tr('Jaar van de foto', 'Year of photo')}
                      </label>
                      <input
                        type="number"
                        min={1970}
                        max={2035}
                        value={jaar}
                        onChange={(e) => setJaar(Number(e.target.value))}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                        required
                      />
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="block text-xs text-neutral-400">
                        {tr('Toelichting of locatie (optioneel)', 'Notes or location (optional)')}
                      </label>
                      <input
                        type="text"
                        value={fotoOmschrijving}
                        onChange={(e) => setFotoOmschrijving(e.target.value)}
                        placeholder={tr('Bijv. Zomervakantie Zweden, net gewassen...', 'E.g. Summer trip, just polished...')}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'onderhoud' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs text-neutral-400">
                        {tr('Onderdeel', 'Component')}
                      </label>
                      <select
                        value={onderhoudOnderdeel}
                        onChange={(e) =>
                          setOnderhoudOnderdeel(e.target.value as OnderhoudRecord['onderdeel'])
                        }
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                      >
                        <option value="Distributieriem">
                          {tr('Distributieriem', 'Timing belt')}
                        </option>
                        <option value="Remmen">{tr('Remmen', 'Brakes')}</option>
                        <option value="Olie">{tr('Olie & Filters', 'Oil & Filters')}</option>
                        <option value="Automaat">{tr('Automaat / Bak', 'Gearbox')}</option>
                        <option value="Airco">{tr('Airco', 'Air conditioning')}</option>
                        <option value="Elektronica">{tr('Elektronica', 'Electronics')}</option>
                        <option value="Onderstel">{tr('Onderstel', 'Suspension')}</option>
                        <option value="Overig">{tr('Overig', 'Other')}</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs text-neutral-400">
                        {tr('Kilometerstand (km)', 'Mileage (km)')}
                      </label>
                      <input
                        type="number"
                        value={onderhoudKm}
                        onChange={(e) => setOnderhoudKm(e.target.value)}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">
                      {tr('Werkzaamheden', 'Work performed')}
                    </label>
                    <textarea
                      rows={3}
                      value={onderhoudOmschrijving}
                      onChange={(e) => setOnderhoudOmschrijving(e.target.value)}
                      placeholder={tr(
                        'Omschrijving van het uitgevoerde onderhoud...',
                        'Description of the maintenance work performed...'
                      )}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                      required
                    />
                    <p className="text-[11px] text-neutral-500">
                      {tr(
                        'AVG-tip: vermeld geen woonadressen, telefoonnummers of bankgegevens van facturen.',
                        'Privacy tip: do not include home addresses, phone numbers or bank details from invoices.'
                      )}
                    </p>
                  </div>

                  <div className="border border-neutral-800 p-3.5 space-y-2.5 text-xs">
                    <label className="flex items-center gap-2 text-neutral-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={heeftFactuur}
                        onChange={(e) => setHeeftFactuur(e.target.checked)}
                        className="accent-white"
                      />
                      <span>
                        {tr('Factuur of werkorder aanwezig', 'Invoice or work order available')}
                      </span>
                    </label>
                    {heeftFactuur && (
                      <input
                        type="text"
                        value={factuurRef}
                        onChange={(e) => setFactuurRef(e.target.value)}
                        placeholder={tr(
                          'Referentie of specialist (optioneel)',
                          'Reference or specialist (optional)'
                        )}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white focus:outline-none"
                      />
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'modificatie' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">
                      {tr('Categorie', 'Category')}
                    </label>
                    <select
                      value={modCategorie}
                      onChange={(e) =>
                        setModCategorie(e.target.value as ModificatieRecord['categorie'])
                      }
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                    >
                      <option value="Motor">{tr('Motor', 'Engine')}</option>
                      <option value="Onderstel">{tr('Onderstel', 'Suspension')}</option>
                      <option value="Remmen">{tr('Remmen', 'Brakes')}</option>
                      <option value="Interieur">{tr('Interieur', 'Interior')}</option>
                      <option value="Exterieur">{tr('Exterieur', 'Exterior')}</option>
                      <option value="Audio">Audio</option>
                      <option value="Elektronica">{tr('Elektronica', 'Electronics')}</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">{tr('Titel', 'Title')}</label>
                    <input
                      type="text"
                      value={modTitel}
                      onChange={(e) => setModTitel(e.target.value)}
                      placeholder={tr('Bijv. 17-inch Volans velgen', 'E.g. 17-inch Volans wheels')}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">
                      {tr('Toelichting', 'Details')}
                    </label>
                    <textarea
                      rows={3}
                      value={modOmschrijving}
                      onChange={(e) => setModOmschrijving(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                      required
                    />
                  </div>
                </div>
              )}

              {activeTab === 'schade' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">
                      {tr('Herstelstatus', 'Repair status')}
                    </label>
                    <select
                      value={herstelstatus}
                      onChange={(e) =>
                        setHerstelstatus(e.target.value as SchadeRecord['herstelstatus'])
                      }
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                    >
                      <option value="Volledig hersteld">
                        {tr('Volledig hersteld', 'Fully repaired')}
                      </option>
                      <option value="Deels hersteld">
                        {tr('Deels hersteld', 'Partially repaired')}
                      </option>
                      <option value="Onhersteld">{tr('Onhersteld', 'Unrepaired')}</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">
                      {tr('Omschrijving', 'Description')}
                    </label>
                    <textarea
                      rows={3}
                      value={schadeOmschrijving}
                      onChange={(e) => setSchadeOmschrijving(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                      required
                    />
                  </div>
                </div>
              )}

              {activeTab === 'verhaal' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs text-neutral-400">
                        {tr('Titel', 'Title')}
                      </label>
                      <input
                        type="text"
                        value={verhaalTitel}
                        onChange={(e) => setVerhaalTitel(e.target.value)}
                        placeholder={tr('Bijv. Reis naar Zweden', 'E.g. Road trip to Sweden')}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs text-neutral-400">
                        {tr('Periode', 'Period')}
                      </label>
                      <input
                        type="text"
                        value={verhaalPeriode}
                        onChange={(e) => setVerhaalPeriode(e.target.value)}
                        placeholder={tr('Bijv. Zomer 2018', 'E.g. Summer 2018')}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">
                      {tr('Verhaal', 'Story')}
                    </label>
                    <textarea
                      rows={4}
                      value={verhaalTekst}
                      onChange={(e) => setVerhaalTekst(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none leading-relaxed"
                      required
                    />
                  </div>
                </div>
              )}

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
                  disabled={
                    isSubmitting ||
                    isUploading ||
                    isImportingInstagram ||
                    (activeTab === 'foto' && uploadedPhotos.length === 0 && !externalFotoUrl.trim())
                  }
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-5 py-2.5 rounded-sm transition-colors disabled:opacity-40"
                >
                  {isSubmitting
                    ? tr('Opslaan...', 'Saving...')
                    : tr('Bijdrage opslaan', 'Save contribution')}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
