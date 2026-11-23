'use client';

import React, { useState } from 'react';
import {
  X,
  Camera,
  Wrench,
  Sliders,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Upload,
  Loader2
} from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { OnderhoudRecord, ModificatieRecord, SchadeRecord } from '@/types/volvo';
import { uploadVehicleMedia } from '@/lib/supabase';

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
  onSuccess
}: AddContributionModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>('foto');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Gedeelde velden
  const [jaar, setJaar] = useState<number>(2026);
  const [datum, setDatum] = useState<string>('Vandaag');

  // Foto velden
  const [fotoTitel, setFotoTitel] = useState('');
  const [fotoOmschrijving, setFotoOmschrijving] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadedFileName(file.name);
    try {
      const res = await uploadVehicleMedia(file, kenteken);
      if (res.url) {
        setFotoUrl(res.url);
      }
    } catch (err) {
      console.error('Upload fout:', err);
    } finally {
      setIsUploading(false);
    }
  };

  // Onderhoud velden
  const [onderhoudKm, setOnderhoudKm] = useState<string>('245000');
  const [onderhoudOnderdeel, setOnderhoudOnderdeel] = useState<OnderhoudRecord['onderdeel']>('Distributieriem');
  const [onderhoudOmschrijving, setOnderhoudOmschrijving] = useState('');
  const [heeftFactuur, setHeeftFactuur] = useState(true);
  const [factuurRef, setFactuurRef] = useState('');

  // Modificatie velden
  const [modCategorie, setModCategorie] = useState<ModificatieRecord['categorie']>('Motor');
  const [modTitel, setModTitel] = useState('');
  const [modOmschrijving, setModOmschrijving] = useState('');

  // Schade velden
  const [schadeOmschrijving, setSchadeOmschrijving] = useState('');
  const [herstelstatus, setHerstelstatus] = useState<SchadeRecord['herstelstatus']>('Volledig hersteld');

  // Verhaal velden
  const [verhaalTitel, setVerhaalTitel] = useState('');
  const [verhaalTekst, setVerhaalTekst] = useState('');
  const [verhaalPeriode, setVerhaalPeriode] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const userProfile = VolvoStore.getUserProfile();
    const auteur = userProfile.naam || 'Anonieme Volvo-liefhebber';

    try {
      if (activeTab === 'foto') {
        VolvoStore.addPhotoContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          titel: fotoTitel || 'Volvo archieffoto',
          omschrijving: fotoOmschrijving || 'Geverifieerde foto van de auto.',
          url: fotoUrl || 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1200&q=80',
          auteur
        });
        setSuccessMessage('Foto succesvol toegevoegd aan de tijdlijn en galerij!');
      } else if (activeTab === 'onderhoud') {
        VolvoStore.addMaintenanceContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          kilometerstand: parseInt(onderhoudKm, 10) || 0,
          onderdeel: onderhoudOnderdeel,
          omschrijving: onderhoudOmschrijving,
          heeftFactuur,
          factuurReferentie: factuurRef || (heeftFactuur ? 'Factuur geverifieerd' : undefined),
          auteur
        });
        setSuccessMessage('Onderhoudsactie vastgelegd en historie-score bijgewerkt!');
      } else if (activeTab === 'modificatie') {
        VolvoStore.addModContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          categorie: modCategorie,
          titel: modTitel,
          omschrijving: modOmschrijving,
          auteur
        });
        setSuccessMessage('Modificatie geregistreerd op de vaste auto-pagina!');
      } else if (activeTab === 'schade') {
        VolvoStore.addDamageContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          omschrijving: schadeOmschrijving,
          herstelstatus,
          auteur
        });
        setSuccessMessage('Schaderegistratie opgeslagen in de historie.');
      } else if (activeTab === 'verhaal') {
        VolvoStore.addStoryContribution({
          kenteken,
          datum,
          jaar: Number(jaar),
          titel: verhaalTitel,
          tekst: verhaalTekst,
          periode: verhaalPeriode || `${jaar}`,
          auteur
        });
        setSuccessMessage('Persoonlijk verhaal vereeuwigd in het levensverhaal van deze Volvo!');
      }

      setTimeout(() => {
        setIsSubmitting(false);
        setSuccessMessage(null);
        onSuccess();
        onClose();
      }, 1200);
    } catch (err) {
      console.error(err);
      setIsSubmitting(false);
    }
  };

  const tabs: { id: TabType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'foto', label: '1. Foto', icon: Camera },
    { id: 'onderhoud', label: '2. Onderhoud', icon: Wrench },
    { id: 'modificatie', label: '3. Modificatie', icon: Sliders },
    { id: 'schade', label: '4. Schade', icon: AlertTriangle },
    { id: 'verhaal', label: '5. Verhaal', icon: BookOpen }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col text-neutral-100">
        {/* Header */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between sticky top-0 bg-neutral-900/95 backdrop-blur-md z-10">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <span>Bijdrage toevoegen aan {kenteken}</span>
            </h3>
            <p className="text-xs text-neutral-400">
              Voeg een nieuw hoofdstuk toe aan het digitale levensverhaal.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Categorie Tabs */}
        <div className="grid grid-cols-5 border-b border-neutral-800 bg-neutral-950 text-xs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSuccessMessage(null);
                }}
                className={`py-3 px-1 flex flex-col items-center gap-1.5 font-medium transition-colors border-b-2 ${
                  isSelected
                    ? 'border-yellow-400 text-yellow-400 bg-neutral-900/60 font-semibold'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate text-[11px]">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Inhoud */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {successMessage ? (
            <div className="py-8 text-center space-y-3 bg-emerald-950/40 border border-emerald-800/80 rounded-xl p-6">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto animate-bounce" />
              <h4 className="text-base font-bold text-emerald-200">{successMessage}</h4>
              <p className="text-xs text-emerald-400/80">De auto-pagina wordt direct bijgewerkt...</p>
            </div>
          ) : (
            <>
              {/* Algemene datum velden */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-400 mb-1">
                    Jaartal van gebeurtenis
                  </label>
                  <input
                    type="number"
                    min={1970}
                    max={2030}
                    value={jaar}
                    onChange={(e) => setJaar(Number(e.target.value))}
                    className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-400 mb-1">
                    Datum weergave
                  </label>
                  <input
                    type="text"
                    value={datum}
                    onChange={(e) => setDatum(e.target.value)}
                    placeholder="bv. 14 april 1995"
                    className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                    required
                  />
                </div>
              </div>

              {/* 1. Foto Formulier */}
              {activeTab === 'foto' && (
                <div className="space-y-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1.5">
                      Foto uploaden of URL opgeven
                    </label>

                    {/* Bestandskiezer / Dropzone */}
                    <div className="border border-dashed border-neutral-700 hover:border-yellow-400/80 rounded-xl p-4 text-center bg-neutral-950/60 transition-colors">
                      <input
                        type="file"
                        id="photo-upload-input"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <label
                        htmlFor="photo-upload-input"
                        className="cursor-pointer flex flex-col items-center justify-center gap-2"
                      >
                        {isUploading ? (
                          <div className="flex items-center gap-2 text-yellow-400 py-3">
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span className="text-xs font-medium">Foto verwerken...</span>
                          </div>
                        ) : fotoUrl ? (
                          <div className="space-y-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={fotoUrl}
                              alt="Voorvertoning"
                              className="max-h-36 mx-auto rounded-lg object-cover border border-neutral-800 shadow"
                            />
                            <div className="text-xs text-emerald-400 flex items-center justify-center gap-1.5 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {uploadedFileName ? `Geüpload: ${uploadedFileName}` : 'Afbeelding geselecteerd'}
                            </div>
                            <span className="text-[11px] text-neutral-400 underline hover:text-white">
                              Klik om een andere foto te kiezen
                            </span>
                          </div>
                        ) : (
                          <>
                            <div className="p-2.5 rounded-full bg-neutral-900 text-yellow-400 border border-neutral-800">
                              <Upload className="w-5 h-5" />
                            </div>
                            <div className="text-xs font-medium text-neutral-200">
                              Klik hier om een foto vanaf je apparaat te uploaden
                            </div>
                            <p className="text-[11px] text-neutral-500">
                              PNG, JPG of WEBP (wordt opgeslagen in p80-legacy-media bucket)
                            </p>
                          </>
                        )}
                      </label>
                    </div>

                    {/* Of handmatige URL invoeren */}
                    <div className="mt-3">
                      <span className="text-[11px] text-neutral-500 block mb-1">
                        Of plak een directe afbeeldings-URL:
                      </span>
                      <input
                        type="url"
                        value={fotoUrl}
                        onChange={(e) => {
                          setFotoUrl(e.target.value);
                          setUploadedFileName(null);
                        }}
                        placeholder="https://... (bijv. Unsplash of externe afbeeldingslink)"
                        className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-yellow-400"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1">
                      Titel van de foto
                    </label>
                    <input
                      type="text"
                      value={fotoTitel}
                      onChange={(e) => setFotoTitel(e.target.value)}
                      placeholder="bv. Zomervakantie Noorwegen 2004"
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1">
                      Toelichting / Omschrijving
                    </label>
                    <textarea
                      rows={3}
                      value={fotoOmschrijving}
                      onChange={(e) => setFotoOmschrijving(e.target.value)}
                      placeholder="Beschrijf de staat van de auto, velgen, locatie..."
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                    />
                  </div>
                </div>
              )}

              {/* 2. Onderhoud Formulier */}
              {activeTab === 'onderhoud' && (
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-400 mb-1">
                        Onderdeel
                      </label>
                      <select
                        value={onderhoudOnderdeel}
                        onChange={(e) => setOnderhoudOnderdeel(e.target.value as any)}
                        className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                      >
                        <option value="Distributieriem">Distributieriem</option>
                        <option value="Remmen">Remmen</option>
                        <option value="Olie">Olie & Filters</option>
                        <option value="Automaat">Automaat / Bak</option>
                        <option value="Airco">Airco</option>
                        <option value="Elektronica">Elektronica</option>
                        <option value="Onderstel">Onderstel</option>
                        <option value="Overig">Overig</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-400 mb-1">
                        Kilometerstand (km)
                      </label>
                      <input
                        type="number"
                        value={onderhoudKm}
                        onChange={(e) => setOnderhoudKm(e.target.value)}
                        placeholder="bv. 248000"
                        className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1">
                      Omschrijving van de werkzaamheden
                    </label>
                    <textarea
                      rows={3}
                      value={onderhoudOmschrijving}
                      onChange={(e) => setOnderhoudOmschrijving(e.target.value)}
                      placeholder="bv. Nieuwe OEM distributieset met waterpomp en spanrol vervangen..."
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                      required
                    />
                  </div>

                  <div className="p-3 bg-neutral-950 border border-neutral-800 rounded-xl space-y-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-neutral-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={heeftFactuur}
                        onChange={(e) => setHeeftFactuur(e.target.checked)}
                        className="rounded border-neutral-700 text-yellow-400 focus:ring-yellow-400"
                      />
                      <span>Factuur of werkorder aanwezig (Verhoogt Historie-Score)</span>
                    </label>
                    {heeftFactuur && (
                      <input
                        type="text"
                        value={factuurRef}
                        onChange={(e) => setFactuurRef(e.target.value)}
                        placeholder="Factuurnummer / Dealer / Bedrag (bv. Broekhuis #2024-918)"
                        className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-1.5 text-xs text-white"
                      />
                    )}
                  </div>
                </div>
              )}

              {/* 3. Modificatie Formulier */}
              {activeTab === 'modificatie' && (
                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1">
                      Categorie
                    </label>
                    <select
                      value={modCategorie}
                      onChange={(e) => setModCategorie(e.target.value as any)}
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                    >
                      <option value="Motor">Motor (Turbo, ECU, inlaat, uitlaat)</option>
                      <option value="Onderstel">Onderstel (Veren, schokdempers, bussen)</option>
                      <option value="Remmen">Remmen (302mm upgrade, klauwen)</option>
                      <option value="Interieur">Interieur (Stoelen, stuurwiel, meters)</option>
                      <option value="Exterieur">Exterieur (Velgen, spoiler, lampen)</option>
                      <option value="Audio">Audio (SC-901 Dolby, Bluetooth retrofit)</option>
                      <option value="Elektronica">Elektronica</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1">
                      Titel van de modificatie
                    </label>
                    <input
                      type="text"
                      value={modTitel}
                      onChange={(e) => setModTitel(e.target.value)}
                      placeholder="bv. 17-inch Volans velgen gemonteerd"
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1">
                      Toelichting & Specificaties
                    </label>
                    <textarea
                      rows={3}
                      value={modOmschrijving}
                      onChange={(e) => setModOmschrijving(e.target.value)}
                      placeholder="Specificaties van de upgrade, merk van de onderdelen..."
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                      required
                    />
                  </div>
                </div>
              )}

              {/* 4. Schade Formulier */}
              {activeTab === 'schade' && (
                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1">
                      Herstelstatus
                    </label>
                    <select
                      value={herstelstatus}
                      onChange={(e) => setHerstelstatus(e.target.value as any)}
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                    >
                      <option value="Volledig hersteld">Volledig hersteld (Onzichtbaar / professioneel spuitwerk)</option>
                      <option value="Deels hersteld">Deels hersteld</option>
                      <option value="Onhersteld">Onhersteld (Lakschade of deukje nog aanwezig)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1">
                      Omschrijving van de schade / gebeurtenis
                    </label>
                    <textarea
                      rows={3}
                      value={schadeOmschrijving}
                      onChange={(e) => setSchadeOmschrijving(e.target.value)}
                      placeholder="bv. Lichte deuk in rechter voorspatbord door fietser. Uitgedeukt zonder spuiten."
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                      required
                    />
                  </div>
                </div>
              )}

              {/* 5. Verhaal Formulier */}
              {activeTab === 'verhaal' && (
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-400 mb-1">
                        Titel van het verhaal
                      </label>
                      <input
                        type="text"
                        value={verhaalTitel}
                        onChange={(e) => setVerhaalTitel(e.target.value)}
                        placeholder="bv. Met deze Volvo naar de Noordkaap"
                        className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-400 mb-1">
                        Betreft periode
                      </label>
                      <input
                        type="text"
                        value={verhaalPeriode}
                        onChange={(e) => setVerhaalPeriode(e.target.value)}
                        placeholder="bv. Zomer 2011"
                        className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-400 mb-1">
                      Het persoonlijke verhaal
                    </label>
                    <textarea
                      rows={4}
                      value={verhaalTekst}
                      onChange={(e) => setVerhaalTekst(e.target.value)}
                      placeholder="“Deze auto was van mijn vader... We reden er ieder jaar mee naar Zweden...”"
                      className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400 leading-relaxed"
                      required
                    />
                  </div>
                </div>
              )}

              {/* Knoppen */}
              <div className="pt-4 border-t border-neutral-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-400 hover:text-white"
                >
                  Annuleren
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-yellow-400 hover:bg-yellow-300 text-neutral-950 font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  {isSubmitting ? 'Toevoegen aan archief...' : 'Bijdrage Opslaan'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
