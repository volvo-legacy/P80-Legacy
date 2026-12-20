'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Home, Search, Bell, User, ArrowRight, Database } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { VolvoCar } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAuthModal } from '@/components/AuthModalContext';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { tr } = useLanguage();
  const { openAuthModal } = useAuthModal();
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [quickKenteken, setQuickKenteken] = useState('');
  const [quickFocused, setQuickFocused] = useState(false);
  const [archiveCars, setArchiveCars] = useState<VolvoCar[]>([]);

  useEffect(() => {
    const update = () => {
      const user = VolvoStore.getCurrentUser();
      setIsLoggedIn(Boolean(user));
      setArchiveCars(VolvoStore.getCars().filter((c) => !c.isRdwRegisterOnly));
      if (user) {
        const notifs = VolvoStore.getNotifications();
        setUnreadCount(notifs.filter((n) => !n.gelezen).length);
      } else {
        setUnreadCount(0);
      }
    };

    update();
    window.addEventListener('p80legacy_storage_updated', update);
    return () => window.removeEventListener('p80legacy_storage_updated', update);
  }, []);

  const handleQuickLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanKenteken(quickKenteken);
    if (!clean) return;
    router.push(`/auto/${clean}`);
    setQuickKenteken('');
  };

  const navItems = [
    {
      label: tr('Overlevingsregister', 'Survival Register'),
      mobileLabel: tr('Register', 'Register'),
      href: '/register',
      icon: Database,
    },
    {
      label: tr('Zoeken', 'Search'),
      mobileLabel: tr('Zoeken', 'Search'),
      href: '/zoeken',
      icon: Search,
    },
    {
      label: tr('Meldingen', 'Notifications'),
      mobileLabel: tr('Meldingen', 'Alerts'),
      href: '/meldingen',
      icon: Bell,
      badge: unreadCount,
    },
    {
      label: isLoggedIn ? tr('Profiel', 'Profile') : tr('Inloggen', 'Sign in'),
      mobileLabel: isLoggedIn ? tr('Profiel', 'Profile') : tr('Inloggen', 'Sign in'),
      href: '/profiel',
      icon: User,
    },
  ];

  const mobileItems = [
    { label: 'Home', mobileLabel: 'Home', href: '/', icon: Home, badge: 0 },
    ...navItems,
  ];

  const isActiveHref = (href: string) =>
    pathname === href || (href !== '/' && pathname.startsWith(href));

  return (
    <>
      <header className="sticky top-0 z-40 bg-neutral-950/95 backdrop-blur-sm border-b border-neutral-800 text-neutral-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <Link href="/" className="flex items-baseline gap-2 shrink-0">
            <span className="text-base font-semibold tracking-[0.18em] uppercase text-white">
              P80 Legacy
            </span>
          </Link>

          <nav className="hidden sm:flex items-center gap-7 text-sm">
            {navItems.map((item) => {
              const active = isActiveHref(item.href);
              const isGuestLoginItem = item.href === '/profiel' && !isLoggedIn;
              if (isGuestLoginItem) {
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => openAuthModal()}
                    className="relative py-5 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <span>{item.label}</span>
                  </button>
                );
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative py-5 transition-colors ${
                    active ? 'text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {Boolean(item.badge && item.badge > 0) && (
                    <span className="ml-1.5 text-[11px] text-neutral-300 tabular-nums">
                      ({item.badge})
                    </span>
                  )}
                  {active && <span className="absolute left-0 right-0 bottom-0 h-px bg-white" />}
                </Link>
              );
            })}
          </nav>

          <form onSubmit={handleQuickLookup} className="hidden md:block w-52 relative">
            <div className="relative">
              <input
                type="text"
                value={quickKenteken}
                onFocus={() => setQuickFocused(true)}
                onBlur={() => setTimeout(() => setQuickFocused(false), 180)}
                onChange={(e) => {
                  setQuickKenteken(e.target.value);
                  setQuickFocused(true);
                }}
                placeholder={tr('Kenteken', 'License plate')}
                aria-label={tr('Kenteken direct openen', 'Open license plate directly')}
                className="w-full bg-transparent border-b border-neutral-700 focus:border-white text-sm pl-0 pr-7 py-1.5 text-neutral-100 placeholder-neutral-500 font-mono tracking-wider uppercase transition-colors focus:outline-none"
              />
              <button
                type="submit"
                disabled={!quickKenteken.trim()}
                className="absolute right-0 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
                title={tr('Direct openen', 'Open directly')}
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {quickFocused && cleanKenteken(quickKenteken).length >= 2 && (() => {
              const cleanQ = cleanKenteken(quickKenteken);
              const matches = archiveCars
                .filter((c) => c.cleanKenteken.includes(cleanQ))
                .slice(0, 4);
              const showDirectRdw =
                cleanQ.length >= 5 &&
                cleanQ.length <= 8 &&
                !matches.some((c) => c.cleanKenteken === cleanQ);

              if (matches.length === 0 && !showDirectRdw) return null;

              return (
                <div className="absolute right-0 top-full mt-2 w-72 z-50 bg-neutral-950 border border-neutral-800 rounded-sm shadow-2xl divide-y divide-neutral-800 overflow-hidden">
                  {matches.map((c) => (
                    <Link
                      key={c.cleanKenteken}
                      href={`/auto/${c.cleanKenteken}`}
                      onClick={() => setQuickKenteken('')}
                      className="flex items-center justify-between gap-2.5 px-3 py-2.5 hover:bg-neutral-900 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <KentekenBadge kenteken={c.kenteken} size="sm" />
                        <span className="text-xs text-neutral-200 truncate">
                          Volvo {c.model} {c.uitvoering}
                        </span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                    </Link>
                  ))}
                  {showDirectRdw && (
                    <Link
                      href={`/auto/${cleanQ}`}
                      onClick={() => setQuickKenteken('')}
                      className="flex items-center justify-between gap-2.5 px-3 py-2.5 bg-neutral-900/50 hover:bg-neutral-900 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <KentekenBadge kenteken={formatKenteken(cleanQ)} size="sm" />
                        <span className="text-xs text-neutral-300">
                          {tr('Open via RDW', 'Open via RDW')}
                        </span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    </Link>
                  )}
                </div>
              );
            })()}
          </form>
        </div>
      </header>

      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-neutral-950/95 backdrop-blur-sm border-t border-neutral-800 py-1.5 px-2 flex items-center justify-around text-neutral-400">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = isActiveHref(item.href);
          const isGuestLoginItem = item.href === '/profiel' && !isLoggedIn;
          if (isGuestLoginItem) {
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => openAuthModal()}
                className="flex flex-col items-center justify-center gap-1 py-1 px-2 text-[11px] font-medium relative transition-colors hover:text-neutral-200 cursor-pointer"
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                </div>
                <span>{item.mobileLabel}</span>
              </button>
            );
          }
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-1 px-2 text-[11px] font-medium relative transition-colors ${
                active ? 'text-white' : 'hover:text-neutral-200'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {Boolean(item.badge && item.badge > 0) && (
                  <span className="absolute -top-1 -right-2 bg-white text-neutral-950 text-[9px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.mobileLabel}</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
