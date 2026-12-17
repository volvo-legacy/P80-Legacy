'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { OnderhoudRecord, ModificatieRecord, SchadeRecord } from '@/types/volvo';
import { uploadVehicleMedia } from '@/lib/supabase';
import { useLanguage } from '@/i18n/LanguageContext';
import { AuthRequiredModalPrompt } from './AuthRequiredModalPrompt';

interface AddContributionModalProps {
  kenteken: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type TabType = 'foto' | 'onderhoud' | 'modificatie' | 'schade' | 'verhaal';

export function AddContributionModal({
  kenteken,
  isOpen,
  onClose,
  onSuccess,
}: AddContributionModalProps) {
  const { tr } = useLanguage();
  const [activeTab, setActiveTab] = useState<TabType>('foto');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [jaar, setJaar] = useState<number>(new Date().getFullYear());
  const [datum, setDatum] = useState<string>('Vandaag');

  // Foto
  const [fotoTitel, setFotoTitel] = useState('');
  const [fotoOmschrijving, setFotoOmschrijving] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [externalFotoUrl, setExternalFotoUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadedFileName(file.name);
    setExternalFotoUrl('');
    try {
      const res = await uploadVehicleMedia(file, kenteken);
      if (res.url) {
        setFotoUrl(res.url);
      } else {
        setUploadError(
          res.error ||
            tr(
              'Kon afbeelding niet verwerken. Kies een JPG, PNG of WEBP bestand.',
              'Could not process image. Please choose a JPG, PNG or WEBP file.'
            )
        );
        setUploadedFileName(null);
      }
    } catch {
      setUploadError(
        tr(
          'Fout bij uploaden van foto. Probeer het opnieuw.',
          'Error uploading photo. Please try again.'
        )
      );
      setUploadedFileName(null);
    } finally {
      setIsUploading(false);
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

    const userProfile = VolvoStore.getUserProfile();
    const auteur = userProfile.naam || tr('Deelnemer', 'Contributor');

    try {
      if (activeTab === 'foto') {
        const finalPhotoUrl = (fotoUrl || externalFotoUrl).trim();
        if (!finalPhotoUrl) {
          setIsSubmitting(false);
          return;
        }
        VolvoStore.addPhotoContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          titel: fotoTitel || tr('Archieffoto', 'Archive photo'),
          omschrijving: fotoOmschrijving || '',
          url: finalPhotoUrl,
          auteur,
        });
        setFotoTitel('');
        setFotoOmschrijving('');
        setFotoUrl('');
        setExternalFotoUrl('');
        setUploadedFileName(null);
        setSuccessMessage(tr('Foto toegevoegd aan het archief.', 'Photo added to the archive.'));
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

              {activeTab === 'foto' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="block text-xs text-neutral-400">
                      {tr('Afbeelding van deze Volvo', 'Photo of this Volvo')}
                    </label>
                    <div className="border border-dashed border-neutral-800 hover:border-neutral-600 p-5 text-center transition-colors">
                      <input
                        type="file"
                        id="photo-upload-input"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <label htmlFor="photo-upload-input" className="cursor-pointer block space-y-2">
                        {isUploading ? (
                          <span className="text-xs text-neutral-400">
                            {tr('Afbeelding verwerken...', 'Processing image...')}
                          </span>
                        ) : fotoUrl || externalFotoUrl ? (
                          <div className="space-y-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={fotoUrl || externalFotoUrl}
                              alt="Preview"
                              className="max-h-36 mx-auto object-cover border border-neutral-800"
                            />
                            <div className="text-xs text-neutral-300">
                              {uploadedFileName || tr('Afbeelding geselecteerd', 'Image selected')}{' '}
                              · {tr('Klik om te wijzigen', 'Click to change')}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1 py-2">
                            <div className="text-xs text-white">
                              {tr('Klik om een foto te kiezen', 'Click to select a photo')}
                            </div>
                            <div className="text-[11px] text-neutral-500">
                              {tr(
                                'JPG, PNG of WEBP · Verborgen GPS/EXIF-locatiedata wordt automatisch gewist',
                                'JPG, PNG or WEBP · Hidden GPS/EXIF location metadata is automatically stripped'
                              )}
                            </div>
                          </div>
                        )}
                      </label>
                    </div>

                    {uploadError && (
                      <p className="text-xs text-rose-300">{uploadError}</p>
                    )}

                    {!uploadedFileName && (
                      <input
                        type="url"
                        value={externalFotoUrl}
                        onChange={(e) => {
                          setExternalFotoUrl(e.target.value);
                          setFotoUrl('');
                          setUploadError(null);
                        }}
                        placeholder={tr(
                          'Of plak een directe afbeeldings-URL (https://...)',
                          'Or paste a direct image URL (https://...)'
                        )}
                        className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none"
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">{tr('Titel', 'Title')}</label>
                    <input
                      type="text"
                      value={fotoTitel}
                      onChange={(e) => setFotoTitel(e.target.value)}
                      placeholder={tr('Bijv. Voorjaarsrit 2024', 'E.g. Spring drive 2024')}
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
                      value={fotoOmschrijving}
                      onChange={(e) => setFotoOmschrijving(e.target.value)}
                      placeholder={tr('Locatie of bijzonderheden...', 'Location or details...')}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white rounded-sm px-3 py-2 text-sm text-white focus:outline-none"
                    />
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
                    (activeTab === 'foto' && !(fotoUrl || externalFotoUrl).trim())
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
