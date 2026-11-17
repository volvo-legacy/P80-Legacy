'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Bell,
  CheckCircle,
  Camera,
  Wrench,
  UserCheck,
  Sparkles,
  ShieldCheck,
  CheckCheck,
  ArrowRight,
  Car
} from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { Melding } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken } from '@/utils/kenteken';

export default function MeldingenPage() {
  const [notifications, setNotifications] = useState<Melding[]>([]);
  const [activeFilter, setActiveFilter] = useState<'alle' | 'ongelezen' | 'eigenaar' | 'foto' | 'onderhoud' | 'claim'>('alle');

  const load = () => {
    setNotifications(VolvoStore.getNotifications());
  };

  useEffect(() => {
    load();
    window.addEventListener('p80legacy_storage_updated', load);
    return () => window.removeEventListener('p80legacy_storage_updated', load);
  }, []);

  const handleMarkAsRead = (id: string) => {
    VolvoStore.markNotificationRead(id);
    load();
  };

  const handleMarkAllRead = () => {
    VolvoStore.markAllNotificationsRead();
    load();
  };

  const filteredNotifs = notifications.filter((n) => {
    if (activeFilter === 'ongelezen') return !n.gelezen;
    if (activeFilter === 'eigenaar') return n.type === 'eigenaar';
    if (activeFilter === 'foto') return n.type === 'foto';
    if (activeFilter === 'onderhoud') return n.type === 'onderhoud';
    if (activeFilter === 'claim') return n.type === 'claim';
    return true;
  });

  const unreadTotal = notifications.filter((n) => !n.gelezen).length;

  const getTypeIcon = (type: Melding['type']) => {
    switch (type) {
      case 'eigenaar':
        return <UserCheck className="w-5 h-5 text-emerald-400" />;
      case 'foto':
        return <Camera className="w-5 h-5 text-sky-400" />;
      case 'onderhoud':
        return <Wrench className="w-5 h-5 text-amber-400" />;
      case 'claim':
        return <ShieldCheck className="w-5 h-5 text-yellow-400" />;
      case 'bijdrage':
      default:
        return <Sparkles className="w-5 h-5 text-purple-400" />;
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8 flex-1 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-950/80 border border-blue-800/80 text-blue-300">
              <Bell className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2.5">
                <span>Meldingen</span>
                {unreadTotal > 0 && (
                  <span className="text-xs bg-blue-600 text-white font-bold px-2 py-0.5 rounded-full">
                    {unreadTotal} nieuw
                  </span>
                )}
              </h1>
              <p className="text-xs sm:text-sm text-neutral-400 mt-0.5">
                Alleen feitelijke gebeurtenissen van gevolgde Volvo’s. Geen likes, geen volgers, geen sociale druk.
              </p>
            </div>
          </div>
        </div>

        {unreadTotal > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="text-xs font-semibold text-neutral-300 hover:text-white bg-neutral-900 border border-neutral-700 hover:border-neutral-600 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-emerald-400" />
            <span>Alles als gelezen markeren</span>
          </button>
        )}
      </div>

      {/* Filter Knoppen */}
      <div className="flex flex-wrap gap-2 text-xs font-medium">
        <button
          onClick={() => setActiveFilter('alle')}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            activeFilter === 'alle'
              ? 'bg-yellow-400 text-neutral-950 font-bold'
              : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
          }`}
        >
          Alle ({notifications.length})
        </button>
        <button
          onClick={() => setActiveFilter('ongelezen')}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            activeFilter === 'ongelezen'
              ? 'bg-yellow-400 text-neutral-950 font-bold'
              : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
          }`}
        >
          Ongelezen ({unreadTotal})
        </button>
        <button
          onClick={() => setActiveFilter('eigenaar')}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            activeFilter === 'eigenaar'
              ? 'bg-emerald-500 text-neutral-950 font-bold'
              : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
          }`}
        >
          Eigenaren
        </button>
        <button
          onClick={() => setActiveFilter('foto')}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            activeFilter === 'foto'
              ? 'bg-sky-500 text-neutral-950 font-bold'
              : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
          }`}
        >
          Nieuwe foto&apos;s
        </button>
        <button
          onClick={() => setActiveFilter('onderhoud')}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            activeFilter === 'onderhoud'
              ? 'bg-amber-500 text-neutral-950 font-bold'
              : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
          }`}
        >
          Onderhoud
        </button>
        <button
          onClick={() => setActiveFilter('claim')}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            activeFilter === 'claim'
              ? 'bg-purple-500 text-neutral-950 font-bold'
              : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
          }`}
        >
          Claims
        </button>
      </div>

      {/* Meldingen Lijst */}
      <div className="space-y-3">
        {filteredNotifs.length === 0 ? (
          <div className="bg-neutral-900/40 border border-neutral-800 rounded-2xl p-12 text-center space-y-3">
            <CheckCircle className="w-10 h-10 text-neutral-600 mx-auto" />
            <h3 className="text-base font-bold text-neutral-200">
              Geen meldingen gevonden
            </h3>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto">
              Je bent helemaal bij! Zodra er een nieuwe foto, eigenaar of onderhoudsactie wordt toegevoegd aan een Volvo die je volgt, verschijnt die hier.
            </p>
          </div>
        ) : (
          filteredNotifs.map((n) => {
            const clean = cleanKenteken(n.kenteken);
            return (
              <div
                key={n.id}
                className={`border rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                  n.gelezen
                    ? 'bg-neutral-900/50 border-neutral-800 text-neutral-400'
                    : 'bg-neutral-900 border-neutral-700/80 shadow-md text-neutral-100 ring-1 ring-blue-500/20'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 shrink-0">
                    {getTypeIcon(n.type)}
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <KentekenBadge kenteken={n.kenteken} size="sm" />
                      <span className="text-xs font-semibold text-neutral-300">
                        {n.autoModel}
                      </span>
                      <span className="text-[11px] text-neutral-500 font-mono">
                        • {n.tijd}
                      </span>
                      {!n.gelezen && (
                        <span className="w-2 h-2 rounded-full bg-blue-500" />
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-white truncate">
                      {n.titel}
                    </h3>

                    <p className="text-xs text-neutral-300 leading-relaxed">
                      {n.bericht}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center pt-2 sm:pt-0 border-t sm:border-t-0 border-neutral-800/80 w-full sm:w-auto justify-between sm:justify-start">
                  {!n.gelezen && (
                    <button
                      onClick={() => handleMarkAsRead(n.id)}
                      className="text-xs text-neutral-400 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 transition-colors"
                      title="Markeer als gelezen"
                    >
                      Markeer gelezen
                    </button>
                  )}

                  <Link
                    href={`/auto/${clean}`}
                    className="bg-neutral-800 hover:bg-neutral-700 text-yellow-400 hover:text-yellow-300 px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors border border-neutral-700"
                  >
                    <span>Bekijk auto</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Filosofie herinnering */}
      <div className="bg-neutral-950 border border-neutral-800/80 rounded-2xl p-5 text-xs text-neutral-400 flex items-center gap-3">
        <Car className="w-5 h-5 text-neutral-500 shrink-0" />
        <p>
          In P80 Legacy ontvang je uitsluitend updates over de levensloop van de klassiekers zelf. Geen interactieve notificaties zoals likes of volgers-aantallen, want de auto is de hoofdpersoon.
        </p>
      </div>
    </div>
  );
}
