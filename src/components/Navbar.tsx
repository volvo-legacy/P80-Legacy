'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Home, Search, Bell, User, Car, ArrowRight } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { cleanKenteken } from '@/utils/kenteken';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [userRole, setUserRole] = useState('Geverifieerde eigenaar');
  const [quickKenteken, setQuickKenteken] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const update = () => {
      const notifs = VolvoStore.getNotifications();
      setUnreadCount(notifs.filter((n) => !n.gelezen).length);
      const profile = VolvoStore.getUserProfile();
      setUserRole(profile.rol);
    };

    update();
    window.addEventListener('p80legacy_storage_updated', update);
    return () => window.removeEventListener('p80legacy_storage_updated', update);
  }, []);

  const handleQuickLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanKenteken(quickKenteken);
    if (!clean) return;

    setIsSearching(true);
    // Check of we direct naar de pagina kunnen
    router.push(`/auto/${clean}`);
    setQuickKenteken('');
    setIsSearching(false);
  };

  const navItems = [
    { label: 'Home', href: '/', icon: Home },
    { label: 'Zoeken', href: '/zoeken', icon: Search },
    { label: 'Meldingen', href: '/meldingen', icon: Bell, badge: unreadCount },
    { label: 'Profiel', href: '/profiel', icon: User }
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-neutral-950/90 backdrop-blur-md border-b border-neutral-800 text-neutral-100 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo & Titel */}
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-700 to-indigo-900 border border-blue-500/30 flex items-center justify-center text-white shadow-md shadow-blue-950/40 group-hover:border-blue-400 transition-all">
              <Car className="w-5 h-5 text-blue-200" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-lg tracking-tight text-white group-hover:text-blue-200 transition-colors">
                  P80 Legacy
                </span>
                <span className="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-blue-950 border border-blue-800/80 text-blue-300">
                  P80 Archief
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 font-medium hidden sm:block">
                De auto blijft. De eigenaar verandert.
              </p>
            </div>
          </Link>

          {/* Snel Kenteken Invoeren in Header */}
          <form onSubmit={handleQuickLookup} className="hidden md:flex items-center relative max-w-xs w-full">
            <div className="relative w-full">
              <input
                type="text"
                value={quickKenteken}
                onChange={(e) => setQuickKenteken(e.target.value)}
                placeholder="Kenteken (bijv. LS-NB-44)..."
                className="w-full bg-neutral-900 border border-neutral-700 focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 text-sm rounded-lg pl-3 pr-9 py-1.5 text-neutral-100 placeholder-neutral-500 font-mono tracking-wider uppercase transition-all"
              />
              <button
                type="submit"
                disabled={isSearching || !quickKenteken.trim()}
                className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-yellow-400 disabled:opacity-30 transition-colors"
                title="Direct openen"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Desktop Navigatie (De 4 hoofdonderdelen) */}
          <nav className="hidden sm:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all relative ${
                    isActive
                      ? 'bg-neutral-800 text-white font-semibold shadow-xs'
                      : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900/80'
                  }`}
                >
                  <div className="relative">
                    <Icon className="w-4 h-4" />
                    {Boolean(item.badge && item.badge > 0) && (
                      <span className="absolute -top-1.5 -right-2 bg-blue-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center animate-pulse">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {/* Actieve Rol Badge */}
            <div className="ml-2 pl-3 border-l border-neutral-800 hidden lg:block">
              <span className="text-xs text-neutral-400 bg-neutral-900 border border-neutral-800 px-2.5 py-1 rounded-full font-medium">
                Rol: <strong className="text-neutral-200">{userRole}</strong>
              </span>
            </div>
          </nav>
        </div>
      </header>

      {/* Mobile Bottom Navigation (Snel bij de 4 hoofdonderdelen) */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-neutral-950/95 backdrop-blur-lg border-t border-neutral-800 py-1.5 px-4 flex items-center justify-around text-neutral-400">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-lg text-xs font-medium relative transition-colors ${
                isActive ? 'text-yellow-400 font-semibold' : 'hover:text-neutral-200'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {Boolean(item.badge && item.badge > 0) && (
                  <span className="absolute -top-1 -right-2 bg-blue-600 text-white text-[9px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
