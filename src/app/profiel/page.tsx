'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { GebruikerProfiel, VolvoCar } from '@/types/volvo';
import { KentekenBadge } from '@/components/KentekenBadge';
import { cleanKenteken } from '@/utils/kenteken';
import { useLanguage } from '@/i18n/LanguageContext';
import { useTheme } from '@/components/ThemeContext';

type AuthMode = 'inloggen' | 'registreren';

export default function ProfielPage() {
  const { tr, tVal } = useLanguage();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [nextPath, setNextPath] = useState<string | null>(null);
  const [profile, setProfile] = useState<GebruikerProfiel | null>(null);
  const [followedCars, setFollowedCars] = useState<VolvoCar[]>([]);
  const [claimedCount, setClaimedCount] = useState(0);
  const [photosCount, setPhotosCount] = useState(0);
  const [storiesCount, setStoriesCount] = useState(0);
  const [maintenanceCount, setMaintenanceCount] = useState(0);

  // Auth formulier state
  const [authMode, setAuthMode] = useState<AuthMode>('inloggen');
  const [naamInput, setNaamInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  // Profielnaam wijzigen
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState('');

  const load = () => {
    const current = VolvoStore.getCurrentUser();
    setProfile(current);
    if (current) {
      setNewName(current.naam);
      const allCars = VolvoStore.getCars();
      const followed = allCars.filter((c) =>
        current.gevolgdeKentekens.some((k) => cleanKenteken(k) === c.cleanKenteken)
      );
      setFollowedCars(followed);
      setClaimedCount(VolvoStore.getUserClaimedCars().length);
      setPhotosCount(VolvoStore.getUserPhotos().length);
      setStoriesCount(VolvoStore.getUserStories().length);
      setMaintenanceCount(VolvoStore.getUserMaintenance().length);
    } else {
      setFollowedCars([]);
      setClaimedCount(0);
      setPhotosCount(0);
      setStoriesCount(0);
      setMaintenanceCount(0);
    }
  };

  useEffect(() => {
    setMounted(true);
    try {
      const rawNext = new URLSearchParams(window.location.search).get('next');
      if (rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//')) {
        setNextPath(rawNext);
      }
    } catch {
      // ignore
    }
    load();
    VolvoStore.syncFromCloud().catch(() => {});
    window.addEventListener('p80legacy_storage_updated', load);
    return () => window.removeEventListener('p80legacy_storage_updated', load);
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsSubmittingAuth(true);

    try {
      if (authMode === 'registreren') {
        const res = await VolvoStore.registerUser({
          naam: naamInput,
          email: emailInput,
          password: passwordInput,
        });
        if (!res.ok) {
          setAuthError(res.error || 'Registreren mislukt.');
        } else {
          setPasswordInput('');
          load();
          if (nextPath) {
            router.push(nextPath);
            return;
          }
        }
      } else {
        const res = await VolvoStore.loginUser({
          email: emailInput,
          password: passwordInput,
        });
        if (!res.ok) {
          setAuthError(res.error || 'Inloggen mislukt.');
        } else {
          setPasswordInput('');
          load();
          if (nextPath) {
            router.push(nextPath);
            return;
          }
        }
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    await VolvoStore.logoutUser();
    setIsEditingName(false);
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

  if (!mounted) {
    return (
      <div className="flex-1 p-16 text-center text-sm text-neutral-500">
        {tr('Laden...', 'Loading...')}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex-1 flex items-center justify-center px-4 py-16 sm:py-24">
        <div className="w-full max-w-md border border-neutral-800 bg-neutral-950 p-8 sm:p-10 space-y-8">
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">Account</div>
            <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
              {authMode === 'inloggen'
                ? tr('Inloggen', 'Sign in')
                : tr('Account aanmaken', 'Create account')}
            </h1>
            <p className="text-sm text-neutral-400 leading-relaxed">
              {authMode === 'inloggen'
                ? tr(
                    "Log in om je gevolgde Volvo's en archiefbijdragen te bekijken.",
                    'Sign in to view your followed Volvos and archive contributions.'
                  )
                : tr(
                    "Maak een account aan om foto's, onderhoud en eigendom toe te voegen aan het archief.",
                    'Create an account to add photos, maintenance records and ownership history to the archive.'
                  )}
            </p>
          </div>

          {nextPath && (
            <div className="border border-neutral-700 bg-neutral-900 px-3.5 py-3 rounded-sm text-xs text-neutral-200 leading-relaxed">
              {tr(
                'Log in of maak gratis een account aan om een Volvo te claimen of historie toe te voegen. Na aanmelding keer je direct terug.',
                'Sign in or create a free account to claim a Volvo or add history. You will return right back afterwards.'
              )}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'registreren' && (
              <div className="space-y-1.5">
                <label className="block text-xs text-neutral-400">{tr('Naam', 'Name')}</label>
                <input
                  type="text"
                  value={naamInput}
                  onChange={(e) => {
                    setNaamInput(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder={tr('Jouw naam', 'Your name')}
                  className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2.5 rounded-sm text-sm focus:outline-none transition-colors"
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs text-neutral-400">
                {tr('E-mailadres', 'Email address')}
              </label>
              <input
                type="email"
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder={tr('naam@voorbeeld.nl', 'name@example.com')}
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2.5 rounded-sm text-sm focus:outline-none transition-colors"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-neutral-400">
                {tr('Wachtwoord', 'Password')}
                {authMode === 'registreren'
                  ? tr(' (min. 6 tekens)', ' (min. 6 characters)')
                  : ''}
              </label>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder="••••••••"
                minLength={authMode === 'registreren' ? 6 : 1}
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2.5 rounded-sm text-sm focus:outline-none transition-colors"
                required
              />
            </div>

            {authError && (
              <p className="text-xs text-rose-300 border border-rose-900 bg-rose-950/40 px-3 py-2 rounded-sm">
                {tVal(authError)}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmittingAuth}
              className="w-full bg-white hover:bg-neutral-200 text-neutral-950 font-medium py-3 rounded-sm text-sm transition-colors disabled:opacity-40"
            >
              {isSubmittingAuth
                ? tr('Bezig...', 'Please wait...')
                : authMode === 'inloggen'
                ? tr('Inloggen', 'Sign in')
                : tr('Account aanmaken', 'Create account')}
            </button>
          </form>

          <div className="pt-4 border-t border-neutral-800 text-xs text-neutral-400">
            {authMode === 'inloggen' ? (
              <span>
                {tr('Heb je geen account, ', "Don't have an account? ")}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('registreren');
                    setAuthError(null);
                  }}
                  className="text-white underline underline-offset-4 hover:text-neutral-200 transition-colors"
                >
                  {tr('registreer dan hier', 'Register here')}
                </button>
                .
              </span>
            ) : (
              <span>
                {tr('Heb je al een account, ', 'Already have an account? ')}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('inloggen');
                    setAuthError(null);
                  }}
                  className="text-white underline underline-offset-4 hover:text-neutral-200 transition-colors"
                >
                  {tr('log dan hier in', 'Sign in here')}
                </button>
                .
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-14 flex-1 w-full">
      {/* 1. Profielkop */}
      <section className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Profiel', 'Profile')}
            </div>
            {isEditingName ? (
              <form onSubmit={handleSaveName} className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="bg-neutral-950 border border-neutral-700 focus:border-white text-white px-3 py-2 rounded-sm text-lg focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors"
                >
                  {tr('Opslaan', 'Save')}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  className="text-neutral-400 hover:text-white text-xs px-3 py-2"
                >
                  {tr('Annuleren', 'Cancel')}
                </button>
              </form>
            ) : (
              <div className="flex items-baseline gap-4">
                <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
                  {profile.naam}
                </h1>
                <button
                  type="button"
                  onClick={() => setIsEditingName(true)}
                  className="text-xs text-neutral-500 hover:text-white transition-colors"
                >
                  {tr('Naam wijzigen', 'Edit name')}
                </button>
              </div>
            )}
            <p className="text-sm text-neutral-400">
              {profile.email ? `${profile.email} · ` : ''}
              {tr('Actief sinds', 'Member since')} {profile.lidSinds}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="self-start sm:self-auto text-xs uppercase tracking-[0.14em] text-neutral-400 hover:text-white border border-neutral-800 hover:border-neutral-600 px-4 py-2.5 rounded-sm transition-colors"
          >
            {tr('Uitloggen', 'Sign out')}
          </button>
        </div>

        {/* 2. Kerncijfers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-neutral-800">
          <Link
            href="/profiel/geclaimd"
            className="group border-r border-b border-neutral-800 hover:bg-neutral-900 p-5 flex flex-col justify-between gap-2 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-neutral-500 group-hover:text-neutral-300 transition-colors">
              <span>{tr("Mijn Volvo's", 'My Volvos')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="text-3xl font-light text-white tabular-nums">{claimedCount}</div>
          </Link>
          <Link
            href="/profiel/fotos"
            className="group border-r border-b border-neutral-800 hover:bg-neutral-900 p-5 flex flex-col justify-between gap-2 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-neutral-500 group-hover:text-neutral-300 transition-colors">
              <span>{tr("Foto's toegevoegd", 'Photos added')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="text-3xl font-light text-white tabular-nums">{photosCount}</div>
          </Link>
          <Link
            href="/profiel/verhalen"
            className="group border-r border-b border-neutral-800 hover:bg-neutral-900 p-5 flex flex-col justify-between gap-2 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-neutral-500 group-hover:text-neutral-300 transition-colors">
              <span>{tr('Verhalen geschreven', 'Stories written')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="text-3xl font-light text-white tabular-nums">{storiesCount}</div>
          </Link>
          <Link
            href="/profiel/onderhoud"
            className="group border-r border-b border-neutral-800 hover:bg-neutral-900 p-5 flex flex-col justify-between gap-2 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-neutral-500 group-hover:text-neutral-300 transition-colors">
              <span>{tr('Onderhoudsregistraties', 'Maintenance entries')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="text-3xl font-light text-white tabular-nums">{maintenanceCount}</div>
          </Link>
        </div>
      </section>

      {/* Persoonlijke Voorkeuren: Weergavethema */}
      <section className="border border-neutral-800 bg-neutral-900/30 p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Persoonlijke weergave', 'Display preference')}
            </div>
            <h3 className="text-base font-medium text-white">
              {tr('Weergavethema', 'Display theme')}
            </h3>
            <p className="text-xs text-neutral-400">
              {tr(
                'Kies jouw voorkeur. Als je niet bent ingelogd staat de site standaard op wit met zwarte letters.',
                'Choose your preference. When not signed in, the site defaults to white with black text.'
              )}
            </p>
          </div>

          <div
            className="inline-grid grid-cols-2 border border-neutral-800 rounded-sm overflow-hidden divide-x divide-neutral-800 shrink-0 self-start sm:self-auto min-w-[200px]"
            role="group"
            aria-label={tr('Weergavethema', 'Display theme')}
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs transition-colors ${
                theme === 'light'
                  ? 'bg-white text-neutral-950 font-medium'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-3 h-3 rounded-[2px] bg-[#ffffff] border border-neutral-500 shrink-0"
              />
              <span>{tr('Wit (standaard)', 'White (default)')}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs transition-colors ${
                theme === 'dark'
                  ? 'bg-white text-neutral-950 font-medium'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-3 h-3 rounded-[2px] bg-[#0b0b0c] border border-neutral-500 shrink-0"
              />
              <span>{tr('Zwart', 'Black')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. Gevolgde Volvo's */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4 border-b border-neutral-800 pb-4">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Volglijst', 'Watchlist')}
            </div>
            <h2 className="text-2xl font-light tracking-tight text-white">
              {tr("Gevolgde Volvo's", 'Followed Volvos')} ({followedCars.length})
            </h2>
          </div>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white transition-colors"
          >
            <span>{tr('Naar Overlevingsregister', 'Go to Survival Register')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {followedCars.length === 0 ? (
          <p className="py-6 text-sm text-neutral-500">
            {tr(
              'Je volgt nog geen Volvo’s. Open een auto-pagina en kies “Volgen”.',
              'You are not following any Volvos yet. Open a car page and click “Follow”.'
            )}
          </p>
        ) : (
          <ul className="divide-y divide-neutral-800 border-b border-neutral-800">
            {followedCars.map((car) => (
              <li
                key={car.cleanKenteken}
                className="py-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <div className="md:col-span-2">
                  <Link href={`/auto/${car.cleanKenteken}`}>
                    <KentekenBadge kenteken={car.kenteken} size="sm" />
                  </Link>
                </div>
                <div className="md:col-span-5">
                  <Link
                    href={`/auto/${car.cleanKenteken}`}
                    className="text-sm text-white hover:underline underline-offset-4 decoration-neutral-600"
                  >
                    Volvo {car.model} {tVal(car.uitvoering)}
                  </Link>
                </div>
                <div className="md:col-span-3 text-xs text-neutral-400">
                  {car.bouwjaar} · {tVal(car.kleur)}
                </div>
                <div className="md:col-span-2 flex items-center md:justify-end gap-4 text-xs">
                  <span className="text-neutral-300 tabular-nums">{car.historieScore}%</span>
                  <button
                    type="button"
                    onClick={() => handleUnfollow(car.kenteken)}
                    className="text-neutral-500 hover:text-white transition-colors"
                  >
                    {tr('Ontvolgen', 'Unfollow')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
