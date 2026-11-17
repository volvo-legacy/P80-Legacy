'use client';

import React, { useState } from 'react';
import { X, Shield, ShieldCheck, ShieldAlert, CheckCircle2, UserCheck, FileCheck } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { VerificationLevel } from '@/types/volvo';

interface ClaimVolvoModalProps {
  kenteken: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function ClaimVolvoModal({
  kenteken,
  isOpen,
  onClose,
  onSuccess
}: ClaimVolvoModalProps) {
  const [naam, setNaam] = useState('');
  const [periode, setPeriode] = useState('2018 - heden');
  const [isHuidig, setIsHuidig] = useState(true);
  const [verificatieNiveau, setVerificatieNiveau] = useState<VerificationLevel>(1);
  const [bewijsOmschrijving, setBewijsOmschrijving] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    VolvoStore.claimVolvo({
      kenteken,
      naam: naam || 'Anonieme eigenaar',
      periode,
      isHuidig,
      verificatieNiveau,
      bewijsOmschrijving: bewijsOmschrijving.trim() || undefined
    });

    setSuccess(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSuccess(false);
      onSuccess();
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col text-neutral-100 overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/95">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-yellow-400/10 text-yellow-400">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                Volvo Claimen ({kenteken})
              </h3>
              <p className="text-xs text-neutral-400">
                “Ik heb deze Volvo gehad” of “Ik ben de huidige eigenaar”
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulier */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {success ? (
            <div className="py-8 text-center space-y-3 bg-emerald-950/40 border border-emerald-800/80 rounded-xl p-6">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto animate-bounce" />
              <h4 className="text-base font-bold text-emerald-200">
                Eigendomsclaim succesvol geregistreerd!
              </h4>
              <p className="text-xs text-emerald-400/80">
                Je bent toegevoegd aan de tab &ldquo;Eigenaren&rdquo; en de historie-score is aangepast.
              </p>
            </div>
          ) : (
            <>
              {/* Eigenaar Naam */}
              <div>
                <label className="block text-xs font-semibold text-neutral-400 mb-1">
                  Naam of roepnaam eigenaar
                </label>
                <input
                  type="text"
                  value={naam}
                  onChange={(e) => setNaam(e.target.value)}
                  placeholder="bv. Robin de Wit of Jan"
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                  required
                />
              </div>

              {/* Status & Periode */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-400 mb-1">
                    Eigendom status
                  </label>
                  <select
                    value={isHuidig ? 'huidig' : 'oud'}
                    onChange={(e) => setIsHuidig(e.target.value === 'huidig')}
                    className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                  >
                    <option value="huidig">Huidige eigenaar</option>
                    <option value="oud">Oud-eigenaar</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-400 mb-1">
                    Bezitsperiode
                  </label>
                  <input
                    type="text"
                    value={periode}
                    onChange={(e) => setPeriode(e.target.value)}
                    placeholder="bv. 2012 - 2018"
                    className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                    required
                  />
                </div>
              </div>

              {/* Verificatie Niveaus per Blueprint */}
              <div className="space-y-2 pt-2">
                <label className="block text-xs font-semibold text-neutral-400">
                  Verificatieniveau selecteren:
                </label>

                <div className="grid grid-cols-1 gap-2 text-xs">
                  {/* Niveau 1 */}
                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      verificatieNiveau === 1
                        ? 'bg-neutral-800 border-yellow-400/80 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="niveau"
                      checked={verificatieNiveau === 1}
                      onChange={() => setVerificatieNiveau(1)}
                      className="mt-0.5 text-yellow-400 focus:ring-yellow-400"
                    />
                    <div>
                      <div className="font-bold flex items-center gap-1.5 text-neutral-200">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                        <span>Niveau 1: Niet bevestigd</span>
                      </div>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Iedereen kan een claim plaatsen ter herinnering. Zichtbaar met claimlabel.
                      </p>
                    </div>
                  </label>

                  {/* Niveau 2 */}
                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      verificatieNiveau === 2
                        ? 'bg-neutral-800 border-sky-400/80 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="niveau"
                      checked={verificatieNiveau === 2}
                      onChange={() => setVerificatieNiveau(2)}
                      className="mt-0.5 text-sky-400 focus:ring-sky-400"
                    />
                    <div>
                      <div className="font-bold flex items-center gap-1.5 text-neutral-200">
                        <Shield className="w-3.5 h-3.5 text-sky-400" />
                        <span>Niveau 2: Community bevestigd</span>
                      </div>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Andere Volvo-liefhebbers of eerdere eigenaren herkennen deze eigenaar.
                      </p>
                    </div>
                  </label>

                  {/* Niveau 3 */}
                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      verificatieNiveau === 3
                        ? 'bg-neutral-800 border-emerald-400/80 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="niveau"
                      checked={verificatieNiveau === 3}
                      onChange={() => setVerificatieNiveau(3)}
                      className="mt-0.5 text-emerald-400 focus:ring-emerald-400"
                    />
                    <div>
                      <div className="font-bold flex items-center gap-1.5 text-neutral-200">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Niveau 3: Geverifieerd (Hoogste betrouwbaarheid)</span>
                      </div>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Onderbouwd met documenten: kentekenbewijs, oude facturen of historische foto&apos;s.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Toelichting bewijs */}
              <div>
                <label className="block text-xs font-semibold text-neutral-400 mb-1 flex items-center gap-1">
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>Bewijs of toelichting (optioneel)</span>
                </label>
                <textarea
                  rows={2}
                  value={bewijsOmschrijving}
                  onChange={(e) => setBewijsOmschrijving(e.target.value)}
                  placeholder="bv. Kentekenbewijs deel 1A aanwezig, aankoopnota Broekhuis Amersfoort uit 2012..."
                  className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-yellow-400"
                />
              </div>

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
                  {isSubmitting ? 'Bezig met claimen...' : 'Claim Bevestigen'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
