'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Shield,
  Camera,
  BookOpen,
  Wrench,
  Car,
  Bookmark,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Edit2
} from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { GebruikerProfiel, UserRole, VolvoCar } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken } from '@/utils/kenteken';

export default function ProfielPage() {
  const [profile, setProfile] = useState<GebruikerProfiel | null>(null);
  const [followedCars, setFollowedCars] = useState<VolvoCar[]>([]);
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState('');

  const load = () => {
    const p = VolvoStore.getUserProfile();
    setProfile(p);
    setNewName(p.naam);

    const allCars = VolvoStore.getCars();
    const followed = allCars.filter((c) =>
      p.gevolgdeKentekens.some((k) => cleanKenteken(k) === c.cleanKenteken)
    );
    setFollowedCars(followed);
  };

  useEffect(() => {
    load();
    window.addEventListener('p80legacy_storage_updated', load);
    return () => window.removeEventListener('p80legacy_storage_updated', load);
  }, []);

  const handleRoleChange = (role: UserRole) => {
    VolvoStore.setUserRole(role);
    load();
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    VolvoStore.updateUserProfile({ naam: newName.trim() });
    setIsEditingName(false);
    load();
  };

  const handleUnfollow = (kenteken: string) => {
    VolvoStore.toggleFollow(kenteken);
    load();
  };

  if (!profile) return null;

  const rolesConfig: {
    role: UserRole;
    description: string;
    capabilities: string[];
    badgeColor: string;
  }[] = [
    {
      role: 'Gast',
      description: 'Standaard bezoeker van het archief',
      capabilities: ['Volvo’s bekijken in het archief', 'Zoeken op kenteken, model en specificaties'],
      badgeColor: 'border-neutral-700 text-neutral-300 bg-neutral-800'
    },
    {
      role: 'Lid',
      description: 'Actieve Volvo-liefhebber met account',
      capabilities: [
        'Bijdragen toevoegen (foto’s, onderhoud, modificaties, verhalen)',
        'Volvo’s volgen en meldingen ontvangen',
        'Reacties en herinneringen plaatsen'
      ],
      badgeColor: 'border-blue-800 text-blue-300 bg-blue-950/80'
    },
    {
      role: 'Geverifieerde eigenaar',
      description: 'Huidige of oud-eigenaar met bevestigde status',
      capabilities: [
        'Eigendom aantonen (Niveau 1, 2 of 3 verificatie)',
        'Historie aanvullen met hogere betrouwbaarheidsscore',
        'Officiële documenten en aankoopnota’s koppelen'
      ],
      badgeColor: 'border-emerald-800 text-emerald-300 bg-emerald-950/80'
    },
    {
      role: 'Moderator',
      description: 'Beheerder van het betrouwbare archief',
      capabilities: [
        'Spam en onjuiste claims verwijderen',
        'Dubbele data controleren en samenvoegen',
        'Eigendomsconflicten beoordelen en beslechten'
      ],
      badgeColor: 'border-purple-800 text-purple-300 bg-purple-950/80'
    }
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-12 flex-1 w-full">
      {/* 1. Header & Persoonlijke Kaart */}
      <section className="bg-neutral-900/90 border border-neutral-800 rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-sm bg-neutral-900 border border-sky-400/40 flex items-center justify-center text-neutral-950 font-semibold text-2xl">
              {profile.naam.charAt(0)}
            </div>
            <div className="space-y-1">
              {isEditingName ? (
                <form onSubmit={handleSaveName} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="bg-neutral-950 border border-neutral-700 text-white px-3 py-1 rounded-sm text-lg font-bold focus:outline-none focus:border-white"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="bg-white text-neutral-950 font-bold px-3 py-1 rounded-sm text-xs"
                  >
                    Opslaan
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingName(false)}
                    className="text-neutral-400 text-xs px-2"
                  >
                    Annuleren
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-semibold text-white">
                    {profile.naam}
                  </h1>
                  <button
                    onClick={() => setIsEditingName(true)}
                    className="p-1 text-neutral-500 hover:text-white transition-colors"
                    title="Naam wijzigen"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>
              )}
              <p className="text-xs text-neutral-400 flex items-center gap-2">
                <span>Lid sinds: <strong>{profile.lidSinds}</strong></span>
                <span>•</span>
                <span>Actieve rol: <strong className="text-sky-300">{profile.rol}</strong></span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-400 font-mono bg-neutral-950 px-3 py-1.5 rounded-sm border border-neutral-800">
              P80 Legacy Archief ID: #{profile.id}
            </span>
          </div>
        </div>

        {/* 2. Statistieken: "Een profiel draait om bijdragen" */}
        <div className="pt-6 border-t border-neutral-800 space-y-3">
          <div className="text-xs uppercase font-bold tracking-wider text-neutral-400 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-300" />
            <span>Bijdragen aan het Archief</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-neutral-950 border border-neutral-800 rounded-sm p-4 text-center space-y-1">
              <Car className="w-5 h-5 text-blue-400 mx-auto" />
              <div className="text-2xl sm:text-3xl font-semibold text-white">{profile.volvosGehad}</div>
              <div className="text-xs text-neutral-400 font-medium">Volvo’s gehad</div>
            </div>

            <div className="bg-neutral-950 border border-neutral-800 rounded-sm p-4 text-center space-y-1">
              <Camera className="w-5 h-5 text-sky-400 mx-auto" />
              <div className="text-2xl sm:text-3xl font-semibold text-white">{profile.fotosToegevoegd}</div>
              <div className="text-xs text-neutral-400 font-medium">Foto’s toegevoegd</div>
            </div>

            <div className="bg-neutral-950 border border-neutral-800 rounded-sm p-4 text-center space-y-1">
              <BookOpen className="w-5 h-5 text-sky-300 mx-auto" />
              <div className="text-2xl sm:text-3xl font-semibold text-white">{profile.verhalenGeschreven}</div>
              <div className="text-xs text-neutral-400 font-medium">Verhalen geschreven</div>
            </div>

            <div className="bg-neutral-950 border border-neutral-800 rounded-sm p-4 text-center space-y-1">
              <Wrench className="w-5 h-5 text-emerald-400 mx-auto" />
              <div className="text-2xl sm:text-3xl font-semibold text-white">{profile.onderhoudsActies}</div>
              <div className="text-xs text-neutral-400 font-medium">Onderhoudsacties</div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Gevolgde Volvo's */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-blue-400" />
            <h2 className="text-xl font-bold text-white">
              Gevolgde Volvo’s ({followedCars.length})
            </h2>
          </div>
          <Link
            href="/zoeken"
            className="text-xs text-sky-300 hover:underline flex items-center gap-1"
          >
            <span>Meer Volvo&apos;s zoeken</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {followedCars.length === 0 ? (
          <div className="bg-neutral-900/40 border border-neutral-800 rounded-sm p-8 text-center space-y-2">
            <Car className="w-8 h-8 text-neutral-600 mx-auto" />
            <p className="text-xs text-neutral-400">
              Je volgt nog geen Volvo&apos;s. Zoek een kenteken en klik op &ldquo;Volgen&rdquo; om updates te ontvangen.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {followedCars.map((car) => (
              <div
                key={car.cleanKenteken}
                className="bg-neutral-900/80 border border-neutral-800 rounded-sm p-4 flex flex-col justify-between space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <KentekenBadge kenteken={car.kenteken} size="sm" />
                  <span className="text-xs font-bold text-emerald-400 font-mono bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
                    {car.historieScore}%
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-white">
                    Volvo {car.model} {car.uitvoering}
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Bouwjaar {car.bouwjaar} • {car.kleur}
                  </p>
                </div>

                <div className="pt-2 border-t border-neutral-800 flex items-center justify-between text-xs">
                  <Link
                    href={`/auto/${car.cleanKenteken}`}
                    className="text-sky-300 hover:underline font-semibold flex items-center gap-1"
                  >
                    <span>Bekijk pagina</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                  <button
                    onClick={() => handleUnfollow(car.kenteken)}
                    className="text-neutral-500 hover:text-neutral-300"
                  >
                    Ontvolgen
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Rollen en Rechtenmatrix per Blueprint */}
      <section className="space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-sky-300" />
            <h2 className="text-xl font-bold text-white">
              Rollen & Rechten in P80 Legacy
            </h2>
          </div>
          <p className="text-xs text-neutral-400">
            Kies hieronder een rol om te testen hoe de app zich gedraagt met verschillende bevoegdheden.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rolesConfig.map((item) => {
            const isCurrent = profile.rol === item.role;
            return (
              <div
                key={item.role}
                onClick={() => handleRoleChange(item.role)}
                className={`border rounded-sm p-5 cursor-pointer transition-all space-y-3 relative ${
                  isCurrent
                    ? 'bg-neutral-900 border-sky-400 ring-1 ring-sky-400/50'
                    : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-md border ${item.badgeColor}`}>
                      {item.role}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-semibold uppercase text-sky-300 bg-sky-400/10 px-2 py-0.5 rounded-sm border border-sky-400/30">
                        Actieve Rol
                      </span>
                    )}
                  </div>

                  <input
                    type="radio"
                    name="active_role"
                    checked={isCurrent}
                    onChange={() => handleRoleChange(item.role)}
                    className="text-sky-300 focus:ring-white"
                  />
                </div>

                <p className="text-xs text-neutral-400">
                  {item.description}
                </p>

                <div className="pt-2 border-t border-neutral-800 space-y-1.5 text-xs text-neutral-300">
                  <div className="font-semibold text-neutral-200 text-[11px] uppercase tracking-wider">
                    Bevoegdheden:
                  </div>
                  {item.capabilities.map((cap, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{cap}</span>
                    </div>
                  ))}
                  {item.role === 'Moderator' && (
                    <div className="pt-2">
                      <Link
                        href="/admin"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 text-xs text-white border-b border-white/60 hover:border-white pb-0.5 transition-colors"
                      >
                        <span>Open Beheeromgeving (/admin)</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filosofie Card */}
      <section className="bg-neutral-950 border border-neutral-800 rounded-sm p-6 text-xs text-neutral-400 space-y-2">
        <h4 className="font-bold text-white text-sm">Kernfilosofie van gebruikersprofielen</h4>
        <p className="leading-relaxed">
          In P80 Legacy zijn profielen niet bedoeld voor zelfpromotie, volgersaantallen of sociale status. Een profiel toont uitsluitend de bijdragen die een liefhebber heeft geleverd aan het behoud van het Nederlandse P80-erfgoed.
        </p>
      </section>
    </div>
  );
}
