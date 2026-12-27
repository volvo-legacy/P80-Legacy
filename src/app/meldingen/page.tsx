'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCheck, SlidersHorizontal } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { GebruikerProfiel, Melding } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken } from '@/utils/kenteken';
import { sanitizeNotificationMessage } from '@/utils/privacy';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAuthModal } from '@/components/AuthModalContext';

type FilterType = 'alle' | 'ongelezen' | 'eigenaar' | 'onderhoud' | 'claim';

export default function MeldingenPage() {
  const { tr, tVal } = useLanguage();
  const { openAuthModal } = useAuthModal();
  const [mounted, setMounted] = useState(false);
  const [currentUser, setCurrentUser] = useState<GebruikerProfiel | null>(null);
  const [notifications, setNotifications] = useState<Melding[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterType>('alle');

  const typeLabel: Record<Melding['type'], string> = {
    eigenaar: tr('Eigendom', 'Ownership'),
    foto: tr('Foto', 'Photo'),
    onderhoud: tr('Onderhoud', 'Maintenance'),
    bijdrage: tr('Bijdrage', 'Contribution'),
    claim: tr('Claim', 'Claim'),
    project: tr('Projectauto', 'Project car'),
    sloop: tr('Sloopmelding', 'Scrapped'),
    beheer: tr('Bericht van Beheer', 'Message from Admin'),
  };

  const load = () => {
    const user = VolvoStore.getCurrentUser();
    setCurrentUser(user);
    setNotifications(user ? VolvoStore.getNotifications() : []);
  };

  useEffect(() => {
    setMounted(true);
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

  if (!mounted) {
    return (
      <div className="flex-1 p-16 text-center text-sm text-neutral-500">
        {tr('Laden...', 'Loading...')}
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="flex-1 flex items-center justify-center px-4 py-20">
        <div className="max-w-md w-full border border-neutral-800 p-8 sm:p-10 space-y-6">
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Meldingen', 'Notifications')}
            </div>
            <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
              {tr('Log in om meldingen te volgen', 'Sign in to follow updates')}
            </h1>
            <p className="text-sm text-neutral-400 leading-relaxed">
              {tr(
                "Met een account kun je P80 Volvo's volgen en updates ontvangen zodra er eigenaren, onderhoud, modificaties, schade of verhalen worden geregistreerd.",
                'Create an account to follow P80 Volvos and receive updates whenever owners, maintenance records, modifications, damage or stories are added.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal({ onSuccess: load })}
            className="inline-flex items-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-5 py-2.5 rounded-sm text-xs transition-colors cursor-pointer"
          >
            <span>{tr('Inloggen of registreren', 'Sign in or register')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const filteredNotifs = notifications.filter((n) => {
    if (activeFilter === 'ongelezen') return !n.gelezen;
    if (activeFilter === 'eigenaar') return n.type === 'eigenaar';
    if (activeFilter === 'onderhoud') return n.type === 'onderhoud';
    if (activeFilter === 'claim') return n.type === 'claim';
    return true;
  });

  const unreadTotal = notifications.filter((n) => !n.gelezen).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10 flex-1 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-800 pb-6">
        <div className="space-y-1.5">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
            {tr('Activiteit', 'Activity')}
          </div>
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            {tr('Meldingen', 'Notifications')}
            {unreadTotal > 0 && (
              <span className="ml-3 text-base text-neutral-400 font-light tabular-nums">
                ({unreadTotal} {tr('ongelezen', 'unread')})
              </span>
            )}
          </h1>
          <p className="text-sm text-neutral-400">
            {tr(
              'Updates en nieuwe hoofdstukken.',
              'Updates and new chapters.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <Link
            href="/profiel#meldingen"
            className="inline-flex items-center gap-2 border border-neutral-800 hover:border-neutral-600 text-neutral-300 hover:text-white px-3.5 py-2.5 rounded-sm text-xs transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{tr('Voorkeuren instellen', 'Notification settings')}</span>
          </Link>

          {unreadTotal > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2.5 rounded-sm text-xs transition-colors cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>{tr('Alles als gelezen markeren', 'Mark all as read')}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {(
          [
            { id: 'alle', label: `${tr('Alle', 'All')} (${notifications.length})` },
            { id: 'ongelezen', label: `${tr('Ongelezen', 'Unread')} (${unreadTotal})` },
            { id: 'eigenaar', label: tr('Eigenaren', 'Owners') },
            { id: 'onderhoud', label: tr('Onderhoud', 'Maintenance') },
            { id: 'claim', label: 'Claims' },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setActiveFilter(f.id)}
            className={`px-3.5 py-2 rounded-sm border transition-colors ${
              activeFilter === f.id
                ? 'bg-white text-neutral-950 border-white font-medium'
                : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white hover:border-neutral-600'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {unreadTotal > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-neutral-900/60 border border-neutral-800 rounded-sm text-xs text-neutral-300">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-white shrink-0" />
            <span>
              {tr(
                `Je hebt ${unreadTotal} ongelezen ${unreadTotal === 1 ? 'melding' : 'meldingen'}.`,
                `You have ${unreadTotal} unread ${unreadTotal === 1 ? 'notification' : 'notifications'}.`
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 text-white hover:underline underline-offset-4 font-medium self-start sm:self-auto cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>{tr('Nu alles als gelezen markeren', 'Mark all as read now')}</span>
          </button>
        </div>
      )}

      {filteredNotifs.length === 0 ? (
        <p className="py-12 border-y border-neutral-800 text-sm text-neutral-500">
          {tr('Geen meldingen voor dit filter.', 'No notifications for this filter.')}
        </p>
      ) : (
        <ul className="divide-y divide-neutral-800 border-y border-neutral-800">
          {filteredNotifs.map((n) => {
            const clean = cleanKenteken(n.kenteken);
            const isAdminDirect = n.type === 'beheer';
            return (
              <li
                key={n.id}
                className={`py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start md:items-center ${
                  isAdminDirect && !n.gelezen ? 'bg-neutral-900/40 px-4 rounded-sm my-1' : ''
                }`}
              >
                <div className="md:col-span-3 space-y-1">
                  <div className="flex items-center gap-2.5">
                    {!n.gelezen && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                    )}
                    {isAdminDirect ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-sm border border-neutral-700 bg-neutral-900 text-[11px] uppercase tracking-[0.14em] text-white font-medium">
                        P80 Legacy Beheer
                      </span>
                    ) : (
                      <Link href={`/auto/${clean}`}>
                        <KentekenBadge kenteken={n.kenteken} size="sm" />
                      </Link>
                    )}
                  </div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                    {typeLabel[n.type]} · {tVal(n.tijd)}
                  </div>
                </div>

                <div className="md:col-span-6 space-y-1">
                  <h3 className={`text-sm ${n.gelezen ? 'text-neutral-300' : 'text-white font-medium'}`}>
                    {isAdminDirect ? n.titel : sanitizeNotificationMessage(n.titel)}
                  </h3>
                  <p className="text-xs text-neutral-400 leading-relaxed whitespace-pre-wrap">
                    {isAdminDirect ? n.bericht : sanitizeNotificationMessage(n.bericht)}
                  </p>
                </div>

                <div className="md:col-span-3 flex items-center md:justify-end gap-4 text-xs">
                  {!n.gelezen && (
                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(n.id)}
                      className="text-neutral-500 hover:text-white transition-colors cursor-pointer"
                    >
                      {tr('Gelezen', 'Read')}
                    </button>
                  )}
                  {!isAdminDirect && clean && (
                    <Link
                      href={`/auto/${clean}`}
                      onClick={() => handleMarkAsRead(n.id)}
                      className="inline-flex items-center gap-1 text-neutral-200 hover:text-white transition-colors"
                    >
                      <span>{tr('Openen', 'Open')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
