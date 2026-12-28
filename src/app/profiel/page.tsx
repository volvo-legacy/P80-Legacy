'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowRight, CarFront, Camera, BookOpen, Wrench } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import {
  DEFAULT_MELDING_VOORKEUREN,
  GebruikerProfiel,
  MeldingVoorkeuren,
  VolvoCar,
  normalizeMeldingVoorkeuren,
} from '@/types/volvo';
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
  const [claimedPlatesPreview, setClaimedPlatesPreview] = useState<string[]>([]);
  const [photosCount, setPhotosCount] = useState(0);
  const [photoUrlsPreview, setPhotoUrlsPreview] = useState<string[]>([]);
  const [storiesCount, setStoriesCount] = useState(0);
  const [latestStoryPreview, setLatestStoryPreview] = useState<{
    titel: string;
    kenteken: string;
  } | null>(null);
  const [maintenanceCount, setMaintenanceCount] = useState(0);
  const [latestMaintPreview, setLatestMaintPreview] = useState<{
    onderdeel: string;
    km: number;
    kenteken: string;
  } | null>(null);
  const [notifPrefs, setNotifPrefs] = useState<MeldingVoorkeuren>(DEFAULT_MELDING_VOORKEUREN);

  // Auth formulier state
  const [authMode, setAuthMode] = useState<AuthMode>('inloggen');
  const [naamInput, setNaamInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccessMessage, setAuthSuccessMessage] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmailInput, setForgotEmailInput] = useState('');
  const [isSubmittingForgot, setIsSubmittingForgot] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);

  // Profielnaam & e-mailadres wijzigen
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState('');
  const [nameEditSuccess, setNameEditSuccess] = useState(false);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [emailEditError, setEmailEditError] = useState<string | null>(null);
  const [emailEditSuccess, setEmailEditSuccess] = useState(false);

  // AVG Account verwijderen
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [removeContributionsOnDelete, setRemoveContributionsOnDelete] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const load = () => {
    const current = VolvoStore.getCurrentUser();
    setProfile(current);
    if (current) {
      setNewName(current.naam);
      setNewEmailInput(current.email || '');
      setConfirmPasswordInput('');
      setNotifPrefs(normalizeMeldingVoorkeuren(current.meldingVoorkeuren));
      const allCars = VolvoStore.getCars();
      const followed = allCars.filter((c) =>
        current.gevolgdeKentekens.some((k) => cleanKenteken(k) === c.cleanKenteken)
      );
      setFollowedCars(followed);
      const userClaims = VolvoStore.getUserClaimedCars();
      const userPhotos = VolvoStore.getUserPhotos();
      const userStories = VolvoStore.getUserStories();
      const userMaint = VolvoStore.getUserMaintenance();

      setClaimedCount(userClaims.length);
      const uniquePlates = Array.from(
        new Set(userClaims.map((c) => c.car?.kenteken || c.claim.carKenteken).filter(Boolean))
      );
      setClaimedPlatesPreview(uniquePlates);

      setPhotosCount(userPhotos.length);
      setPhotoUrlsPreview(
        userPhotos
          .map((p) => p.photo.url)
          .filter(Boolean)
          .slice(0, 3)
      );

      setStoriesCount(userStories.length);
      setLatestStoryPreview(
        userStories[0]
          ? {
              titel: userStories[0].story.titel,
              kenteken: userStories[0].car?.kenteken || userStories[0].story.carKenteken,
            }
          : null
      );

      setMaintenanceCount(userMaint.length);
      setLatestMaintPreview(
        userMaint[0]
          ? {
              onderdeel: userMaint[0].record.onderdeel,
              km: userMaint[0].record.kilometerstand,
              kenteken: userMaint[0].car?.kenteken || userMaint[0].record.carKenteken,
            }
          : null
      );
    } else {
      setFollowedCars([]);
      setClaimedCount(0);
      setClaimedPlatesPreview([]);
      setPhotosCount(0);
      setPhotoUrlsPreview([]);
      setStoriesCount(0);
      setLatestStoryPreview(null);
      setMaintenanceCount(0);
      setLatestMaintPreview(null);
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
        if (!privacyAccepted) {
          setAuthError(
            tr(
              'Ga eerst akkoord met de privacyverklaring om een account aan te maken.',
              'Please accept the privacy policy first to create an account.'
            )
          );
          return;
        }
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
    setNameEditSuccess(true);
    setTimeout(() => setNameEditSuccess(false), 3500);
    load();
  };

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmailInput.trim()) return;
    if (!confirmPasswordInput) {
      setEmailEditError(
        tr(
          'Vul je huidige wachtwoord in ter bevestiging van de wijziging.',
          'Please enter your current password to confirm this change.'
        )
      );
      return;
    }
    setIsSavingEmail(true);
    setEmailEditError(null);
    const res = await VolvoStore.updateMyEmail(
      newEmailInput.trim(),
      confirmPasswordInput
    );
    setIsSavingEmail(false);
    if (!res.ok) {
      setEmailEditError(res.error || tr('Kon e-mailadres niet wijzigen.', 'Could not update email.'));
      return;
    }
    setIsEditingEmail(false);
    setConfirmPasswordInput('');
    setEmailEditSuccess(true);
    setTimeout(() => setEmailEditSuccess(false), 3500);
    load();
  };

  const handleUnfollow = (kenteken: string) => {
    VolvoStore.toggleFollow(kenteken);
    load();
  };

  const handleUpdateNotifPref = (patch: Partial<MeldingVoorkeuren>) => {
    const updated = VolvoStore.updateNotificationPreferences(patch);
    setNotifPrefs(updated);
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
              <div className="flex items-center justify-between">
                <label className="block text-xs text-neutral-400">
                  {tr('Wachtwoord', 'Password')}
                  {authMode === 'registreren'
                    ? tr(' (min. 6 tekens)', ' (min. 6 characters)')
                    : ''}
                </label>
                {authMode === 'inloggen' && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmailInput(emailInput || '');
                      setForgotError(null);
                      setForgotMessage(null);
                      setShowForgotModal(true);
                    }}
                    className="text-xs text-neutral-400 hover:text-white underline underline-offset-4 transition-colors"
                  >
                    {tr('Wachtwoord vergeten?', 'Forgot password?')}
                  </button>
                )}
              </div>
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

            {authMode === 'registreren' && (
              <label className="flex items-start gap-2.5 text-xs text-neutral-400 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => {
                    setPrivacyAccepted(e.target.checked);
                    if (authError) setAuthError(null);
                  }}
                  className="mt-0.5 accent-white"
                  required
                />
                <span className="leading-relaxed">
                  {tr('Ik ga akkoord met de ', 'I agree to the ')}
                  <Link
                    href="/privacy"
                    target="_blank"
                    className="text-white underline underline-offset-4 hover:text-neutral-300"
                  >
                    {tr('Privacyverklaring (AVG)', 'Privacy Policy (GDPR)')}
                  </Link>
                  {tr(
                    '. Mijn achternaam wordt openbaar afgekort (bijv. Jan V.) en mijn e-mailadres blijft privé.',
                    '. My surname is abbreviated publicly and my email remains private.'
                  )}
                </span>
              </label>
            )}

            {authError && (
              <p className="text-xs text-rose-300 border border-rose-900 bg-rose-950/40 px-3 py-2 rounded-sm">
                {tVal(authError)}
              </p>
            )}

            {authSuccessMessage && (
              <p className="text-xs text-emerald-300 border border-emerald-900 bg-emerald-950/40 px-3 py-2 rounded-sm">
                {tVal(authSuccessMessage)}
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
                    setAuthSuccessMessage(null);
                  }}
                  className="text-white underline underline-offset-4 hover:text-neutral-200 transition-colors cursor-pointer"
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
                    setAuthSuccessMessage(null);
                  }}
                  className="text-white underline underline-offset-4 hover:text-neutral-200 transition-colors cursor-pointer"
                >
                  {tr('log dan hier in', 'Sign in here')}
                </button>
                .
              </span>
            )}
          </div>
        </div>

        {/* Modal: Wachtwoord vergeten */}
        {showForgotModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 overflow-y-auto">
            <div className="bg-neutral-950 border border-neutral-800 w-full max-w-md p-6 sm:p-8 space-y-6 rounded-sm text-neutral-100">
              <div className="space-y-1.5">
                <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                  {tr('Herstel', 'Recovery')}
                </div>
                <h3 className="text-xl font-light text-white">
                  {tr('Wachtwoord vergeten', 'Forgot password')}
                </h3>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {tr(
                    'Vul je e-mailadres in. We sturen je direct een veilige link waarmee je een nieuw wachtwoord kunt instellen.',
                    'Enter your email address. We will send you a secure link to set a new password.'
                  )}
                </p>
              </div>

              {forgotMessage ? (
                <div className="space-y-4">
                  <p className="text-xs text-emerald-300 border border-emerald-900 bg-emerald-950/40 p-3.5 rounded-sm leading-relaxed">
                    {forgotMessage}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotModal(false);
                      setForgotMessage(null);
                    }}
                    className="w-full bg-white hover:bg-neutral-200 text-neutral-950 font-medium py-2.5 rounded-sm text-xs transition-colors cursor-pointer"
                  >
                    {tr('Sluiten', 'Close')}
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setForgotError(null);
                    setForgotMessage(null);
                    setIsSubmittingForgot(true);
                    try {
                      const res = await VolvoStore.requestPasswordReset(forgotEmailInput);
                      if (!res.ok) {
                        setForgotError(
                          res.error ||
                            tr('Kon herstellink niet versturen.', 'Could not send reset link.')
                        );
                        return;
                      }
                      setForgotMessage(
                        tr(
                          `Als er een account bestaat voor ${forgotEmailInput}, is er zojuist een herstellink verzonden naar je mailbox. Controleer ook je spamfolder.`,
                          `If an account exists for ${forgotEmailInput}, a reset link has just been sent to your inbox. Please check your spam folder too.`
                        )
                      );
                    } catch {
                      setForgotError(
                        tr(
                          'Er is een onverwachte fout opgetreden.',
                          'An unexpected error occurred.'
                        )
                      );
                    } finally {
                      setIsSubmittingForgot(false);
                    }
                  }}
                  className="space-y-4"
                >
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-400">
                      {tr('E-mailadres', 'Email address')}
                    </label>
                    <input
                      type="email"
                      required
                      value={forgotEmailInput}
                      onChange={(e) => {
                        setForgotEmailInput(e.target.value);
                        if (forgotError) setForgotError(null);
                      }}
                      placeholder="naam@voorbeeld.nl"
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2.5 rounded-sm text-sm focus:outline-none transition-colors"
                      autoFocus
                    />
                  </div>

                  {forgotError && (
                    <p className="text-xs text-rose-300 border border-rose-900 bg-rose-950/40 px-3 py-2 rounded-sm">
                      {forgotError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotModal(false);
                        setForgotError(null);
                      }}
                      className="text-neutral-400 hover:text-white px-3 py-2 text-xs transition-colors cursor-pointer"
                    >
                      {tr('Annuleren', 'Cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingForgot || !forgotEmailInput.trim()}
                      className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmittingForgot
                        ? tr('Versturen...', 'Sending...')
                        : tr('Herstellink sturen', 'Send reset link')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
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
            <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
              {profile.naam}
            </h1>
            <p className="text-sm text-neutral-400">
              {tr('Lid op P80 Legacy sinds', 'Member on P80 Legacy since')} {profile.lidSinds}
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

        {/* 2. Persoonlijke Garage- & Archiefkaarten */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Kaart 1: Mijn Volvo's */}
          <Link
            href="/profiel/geclaimd"
            className="group border border-neutral-800 hover:border-neutral-500 bg-neutral-900/25 hover:bg-neutral-900/60 rounded-sm p-5 flex flex-col justify-between gap-5 transition-all duration-200"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-sm border border-neutral-800 bg-neutral-950 flex items-center justify-center text-neutral-300 group-hover:text-white group-hover:border-neutral-600 transition-colors">
                  <CarFront className="w-4 h-4 stroke-[1.75]" />
                </div>
                <ArrowRight className="w-4 h-4 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
              </div>

              <div>
                <div className="text-3xl sm:text-4xl font-light tracking-tight text-white tabular-nums leading-none">
                  {claimedCount}
                </div>
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-400 group-hover:text-neutral-200 transition-colors pt-2">
                  {tr("Mijn Volvo's", 'My Volvos')}
                </div>
              </div>
            </div>

            <div className="pt-3.5 border-t border-neutral-800/80 min-h-[44px] flex items-center">
              {claimedPlatesPreview.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {claimedPlatesPreview.slice(0, 2).map((plate) => (
                    <KentekenBadge key={plate} kenteken={plate} size="sm" />
                  ))}
                  {claimedPlatesPreview.length > 2 && (
                    <span className="text-[11px] font-mono text-neutral-400 px-1.5 py-0.5 border border-neutral-800 rounded-sm">
                      +{claimedPlatesPreview.length - 2}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs text-neutral-500 group-hover:text-neutral-300 transition-colors">
                  {tr('Zoek & claim je P80 →', 'Find & claim your P80 →')}
                </span>
              )}
            </div>
          </Link>

          {/* Kaart 2: Foto's toegevoegd */}
          <Link
            href="/profiel/fotos"
            className="group border border-neutral-800 hover:border-neutral-500 bg-neutral-900/25 hover:bg-neutral-900/60 rounded-sm p-5 flex flex-col justify-between gap-5 transition-all duration-200"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-sm border border-neutral-800 bg-neutral-950 flex items-center justify-center text-neutral-300 group-hover:text-white group-hover:border-neutral-600 transition-colors">
                  <Camera className="w-4 h-4 stroke-[1.75]" />
                </div>
                <ArrowRight className="w-4 h-4 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
              </div>

              <div>
                <div className="text-3xl sm:text-4xl font-light tracking-tight text-white tabular-nums leading-none">
                  {photosCount}
                </div>
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-400 group-hover:text-neutral-200 transition-colors pt-2">
                  {tr("Foto's toegevoegd", 'Photos added')}
                </div>
              </div>
            </div>

            <div className="pt-3.5 border-t border-neutral-800/80 min-h-[44px] flex items-center">
              {photoUrlsPreview.length > 0 ? (
                <div className="flex items-center gap-1.5">
                  {photoUrlsPreview.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative w-11 h-7 rounded-[2px] overflow-hidden border border-neutral-700/80 bg-neutral-950 shrink-0"
                    >
                      <Image
                        src={url}
                        alt=""
                        fill
                        unoptimized
                        sizes="44px"
                        className="object-cover"
                      />
                    </div>
                  ))}
                  {photosCount > 3 && (
                    <span className="text-[11px] font-mono text-neutral-400 pl-1 tabular-nums">
                      +{photosCount - 3}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs text-neutral-500 group-hover:text-neutral-300 transition-colors">
                  {tr("Deel foto's in het archief →", 'Share photos in archive →')}
                </span>
              )}
            </div>
          </Link>

          {/* Kaart 3: Verhalen geschreven */}
          <Link
            href="/profiel/verhalen"
            className="group border border-neutral-800 hover:border-neutral-500 bg-neutral-900/25 hover:bg-neutral-900/60 rounded-sm p-5 flex flex-col justify-between gap-5 transition-all duration-200"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-sm border border-neutral-800 bg-neutral-950 flex items-center justify-center text-neutral-300 group-hover:text-white group-hover:border-neutral-600 transition-colors">
                  <BookOpen className="w-4 h-4 stroke-[1.75]" />
                </div>
                <ArrowRight className="w-4 h-4 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
              </div>

              <div>
                <div className="text-3xl sm:text-4xl font-light tracking-tight text-white tabular-nums leading-none">
                  {storiesCount}
                </div>
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-400 group-hover:text-neutral-200 transition-colors pt-2">
                  {tr('Verhalen geschreven', 'Stories written')}
                </div>
              </div>
            </div>

            <div className="pt-3.5 border-t border-neutral-800/80 min-h-[44px] flex items-center">
              {latestStoryPreview ? (
                <div className="border-l-2 border-neutral-700 pl-2.5 min-w-0">
                  <div className="text-xs text-neutral-200 truncate font-medium">
                    {latestStoryPreview.titel}
                  </div>
                  <div className="text-[11px] font-mono text-neutral-500">
                    {latestStoryPreview.kenteken}
                  </div>
                </div>
              ) : (
                <span className="text-xs text-neutral-500 group-hover:text-neutral-300 transition-colors">
                  {tr('Schrijf een herinnering →', 'Write a memory →')}
                </span>
              )}
            </div>
          </Link>

          {/* Kaart 4: Onderhoudsregistraties */}
          <Link
            href="/profiel/onderhoud"
            className="group border border-neutral-800 hover:border-neutral-500 bg-neutral-900/25 hover:bg-neutral-900/60 rounded-sm p-5 flex flex-col justify-between gap-5 transition-all duration-200"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-sm border border-neutral-800 bg-neutral-950 flex items-center justify-center text-neutral-300 group-hover:text-white group-hover:border-neutral-600 transition-colors">
                  <Wrench className="w-4 h-4 stroke-[1.75]" />
                </div>
                <ArrowRight className="w-4 h-4 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
              </div>

              <div>
                <div className="text-3xl sm:text-4xl font-light tracking-tight text-white tabular-nums leading-none">
                  {maintenanceCount}
                </div>
                <div className="text-xs uppercase tracking-[0.14em] text-neutral-400 group-hover:text-neutral-200 transition-colors pt-2">
                  {tr('Onderhoudsregistraties', 'Maintenance entries')}
                </div>
              </div>
            </div>

            <div className="pt-3.5 border-t border-neutral-800/80 min-h-[44px] flex items-center">
              {latestMaintPreview ? (
                <div className="min-w-0">
                  <div className="text-xs text-neutral-200 truncate font-medium">
                    {tVal(latestMaintPreview.onderdeel)}
                  </div>
                  <div className="text-[11px] font-mono text-neutral-500 tabular-nums">
                    {latestMaintPreview.kenteken}
                    {latestMaintPreview.km > 0
                      ? ` · ${latestMaintPreview.km.toLocaleString('nl-NL')} km`
                      : ''}
                  </div>
                </div>
              ) : (
                <span className="text-xs text-neutral-500 group-hover:text-neutral-300 transition-colors">
                  {tr('Houd je logboek bij →', 'Log service history →')}
                </span>
              )}
            </div>
          </Link>
        </div>
      </section>

      {/* Account & Inloggegevens (Naam & E-mailadres) */}
      <section className="border border-neutral-800 bg-neutral-900/30 p-5 sm:p-6 space-y-6">
        <div className="space-y-1">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
            {tr('Inloggegevens & Account', 'Account & Login Credentials')}
          </div>
          <h3 className="text-base font-medium text-white">
            {tr('Accountgegevens', 'Account Details')}
          </h3>
          <p className="text-xs text-neutral-400">
            {tr(
              'Beheer hier jouw weergavenaam en inlog-e-mailadres. Op openbare pagina’s wordt je achternaam automatisch afgekort en blijft je e-mailadres altijd verborgen.',
              'Manage your display name and login email address. On public pages your surname is automatically abbreviated and your email remains private.'
            )}
          </p>
        </div>

        <div className="divide-y divide-neutral-800 border-t border-neutral-800">
          {/* Rij 1: Naam lid */}
          <div className="py-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-white">
                  {tr('Naam', 'Name')}
                </div>
                <div className="text-xs text-neutral-400">
                  {tr('Wordt getoond bij jouw geclaimde auto’s, foto’s en verhalen.', 'Shown on your claimed cars, photos and stories.')}
                </div>
              </div>

              {!isEditingName && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0 self-start sm:self-auto">
                  <div className="px-3.5 py-1.5 rounded-sm bg-neutral-950 border border-neutral-800 text-xs text-white font-medium">
                    {profile.naam}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewName(profile.naam || '');
                      setIsEditingName(true);
                    }}
                    className="border border-neutral-800 hover:border-neutral-600 text-neutral-200 hover:text-white px-3.5 py-1.5 rounded-sm text-xs transition-colors cursor-pointer"
                  >
                    {tr('Naam wijzigen', 'Change name')}
                  </button>
                </div>
              )}
            </div>

            {nameEditSuccess && (
              <div className="p-2.5 bg-emerald-950/40 border border-emerald-900 text-emerald-300 text-xs rounded-sm">
                {tr('Naam succesvol bijgewerkt!', 'Name updated successfully!')}
              </div>
            )}

            {isEditingName && (
              <form onSubmit={handleSaveName} className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Volledige naam"
                    className="bg-neutral-950 border border-neutral-700 focus:border-white text-white px-3.5 py-2 rounded-sm text-sm focus:outline-none w-full sm:w-72"
                    autoFocus
                    required
                  />
                  <button
                    type="submit"
                    className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors cursor-pointer"
                  >
                    {tr('Opslaan', 'Save')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingName(false);
                      setNewName(profile.naam || '');
                    }}
                    className="text-neutral-400 hover:text-white text-xs px-3 py-2 cursor-pointer"
                  >
                    {tr('Annuleren', 'Cancel')}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Rij 2: E-mailadres */}
          <div className="py-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-white">
                  {tr('E-mailadres (inlognaam)', 'Email address (login)')}
                </div>
                <div className="text-xs text-neutral-400">
                  {tr('Het e-mailadres waarmee je inlogt op P80 Legacy.', 'The email address used to sign in to P80 Legacy.')}
                </div>
              </div>

              {!isEditingEmail && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0 self-start sm:self-auto">
                  <div className="px-3.5 py-1.5 rounded-sm bg-neutral-950 border border-neutral-800 text-xs font-mono text-neutral-200">
                    {profile.email || tr('Geen e-mailadres ingesteld', 'No email address configured')}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewEmailInput(profile.email || '');
                      setConfirmPasswordInput('');
                      setEmailEditError(null);
                      setIsEditingEmail(true);
                    }}
                    className="border border-neutral-800 hover:border-neutral-600 text-neutral-200 hover:text-white px-3.5 py-1.5 rounded-sm text-xs transition-colors cursor-pointer"
                  >
                    {tr('E-mailadres wijzigen', 'Change email address')}
                  </button>
                </div>
              )}
            </div>

            {emailEditSuccess && (
              <div className="p-2.5 bg-emerald-950/40 border border-emerald-900 text-emerald-300 text-xs rounded-sm">
                {tr(
                  'E-mailadres succesvol bijgewerkt! Voortaan log je in met je nieuwe e-mailadres.',
                  'Email address updated successfully! You can now sign in using your new email address.'
                )}
              </div>
            )}

            {isEditingEmail && (
              <form
                onSubmit={handleSaveEmail}
                className="space-y-4 pt-1"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-300 font-medium">
                      {tr('Nieuw e-mailadres (inlognaam)', 'New email address (login)')}
                    </label>
                    <input
                      type="email"
                      value={newEmailInput}
                      onChange={(e) => {
                        setNewEmailInput(e.target.value);
                        if (emailEditError) setEmailEditError(null);
                      }}
                      placeholder="naam@voorbeeld.nl"
                      className="w-full bg-neutral-950 border border-neutral-700 focus:border-white text-white px-3.5 py-2 rounded-sm text-sm font-mono focus:outline-none"
                      autoFocus
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-neutral-300 font-medium">
                      {tr('Huidig wachtwoord ter bevestiging', 'Current password to confirm')}
                    </label>
                    <input
                      type="password"
                      value={confirmPasswordInput}
                      onChange={(e) => {
                        setConfirmPasswordInput(e.target.value);
                        if (emailEditError) setEmailEditError(null);
                      }}
                      placeholder="••••••••"
                      className="w-full bg-neutral-950 border border-neutral-700 focus:border-white text-white px-3.5 py-2 rounded-sm text-sm focus:outline-none"
                      required
                    />
                  </div>
                </div>

                {emailEditError && (
                  <p className="text-xs text-rose-300 border border-rose-900 bg-rose-950/40 px-3.5 py-2.5 rounded-sm">
                    {emailEditError}
                  </p>
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={isSavingEmail}
                    className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingEmail ? tr('Verifiëren...', 'Verifying...') : tr('Bevestigen & opslaan', 'Confirm & save')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingEmail(false);
                      setEmailEditError(null);
                      setConfirmPasswordInput('');
                      setNewEmailInput(profile.email || '');
                    }}
                    className="text-neutral-400 hover:text-white text-xs px-3 py-2 cursor-pointer"
                  >
                    {tr('Annuleren', 'Cancel')}
                  </button>
                </div>
              </form>
            )}
          </div>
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

      {/* Persoonlijke Voorkeuren: Meldingsvoorkeuren */}
      <section
        id="meldingen"
        className="border border-neutral-800 bg-neutral-900/30 p-5 sm:p-6 space-y-6 scroll-mt-24"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-neutral-800">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Meldingsvoorkeuren', 'Notification preferences')}
            </div>
            <h3 className="text-base font-medium text-white">
              {tr('Welke meldingen wil je ontvangen?', 'Which notifications would you like to receive?')}
            </h3>
            <p className="text-xs text-neutral-400">
              {tr(
                'Standaard staan alle meldingen aan. Kies hieronder van welke auto’s en onderwerpen je updates ziet onder Meldingen.',
                'All notifications are enabled by default. Choose which cars and topics appear in your Notifications feed.'
              )}
            </p>
          </div>

          <div
            className="inline-grid grid-cols-1 sm:grid-cols-2 border border-neutral-800 rounded-sm overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-neutral-800 shrink-0 self-start lg:self-auto"
            role="group"
            aria-label={tr('Meldingsbereik', 'Notification scope')}
          >
            <button
              type="button"
              onClick={() => handleUpdateNotifPref({ bereik: 'alle' })}
              className={`px-3.5 py-2.5 text-xs transition-colors cursor-pointer ${
                notifPrefs.bereik === 'alle'
                  ? 'bg-white text-neutral-950 font-medium'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white'
              }`}
            >
              {tr("Alle P80's (standaard)", 'All P80s (default)')}
            </button>
            <button
              type="button"
              onClick={() => handleUpdateNotifPref({ bereik: 'gevolgd' })}
              className={`px-3.5 py-2.5 text-xs transition-colors cursor-pointer ${
                notifPrefs.bereik === 'gevolgd'
                  ? 'bg-white text-neutral-950 font-medium'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white'
              }`}
            >
              {tr("Alleen mijn & gevolgde Volvo's", 'Only my & followed Volvos')}
            </button>
          </div>
        </div>

        <div className="divide-y divide-neutral-800">
          {(
            [
              {
                key: 'claims' as const,
                title: tr('Nieuwe eigenaren & claims', 'New owners & claims'),
                desc: tr(
                  'Melding zodra een (oud-)eigenaar een Volvo claimt of bevestigt.',
                  'Notify when a current or former owner claims a Volvo.'
                ),
              },
              {
                key: 'bijdragen' as const,
                title: tr('Verhalen & modificaties', 'Stories & modifications'),
                desc: tr(
                  'Melding bij nieuwe persoonlijke verhalen, modificaties of schademeldingen.',
                  'Notify when personal stories, modifications or damage entries are shared.'
                ),
              },
              {
                key: 'onderhoud' as const,
                title: tr('Onderhoudsregistraties', 'Maintenance entries'),
                desc: tr(
                  'Melding wanneer nieuw onderhoud aan een Volvo wordt vastgelegd.',
                  'Notify when new maintenance history is logged.'
                ),
              },
              {
                key: 'projecten' as const,
                title: tr("Projectauto's in herstel", 'Project cars in restoration'),
                desc: tr(
                  'Melding wanneer een geschorste Volvo als restauratieproject wordt aangemeld.',
                  'Notify when an off-road Volvo is registered as an active restoration project.'
                ),
              },
              {
                key: 'sloop' as const,
                title: tr('Sloopmeldingen', 'Scrapped reports'),
                desc: tr(
                  'Melding wanneer een P80 definitief als gesloopt of gedemonteerd wordt afgemeld.',
                  'Notify when a P80 is permanently reported as scrapped or dismantled.'
                ),
              },
            ]
          ).map((item) => {
            const isEnabled = notifPrefs[item.key];
            return (
              <div
                key={item.key}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="text-sm text-white font-medium">{item.title}</div>
                  <div className="text-xs text-neutral-400">{item.desc}</div>
                </div>

                <div
                  className="inline-grid grid-cols-2 border border-neutral-800 rounded-sm overflow-hidden divide-x divide-neutral-800 shrink-0 self-start sm:self-auto min-w-[132px]"
                  role="group"
                  aria-label={item.title}
                >
                  <button
                    type="button"
                    onClick={() => handleUpdateNotifPref({ [item.key]: true })}
                    className={`px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                      isEnabled
                        ? 'bg-white text-neutral-950 font-medium'
                        : 'bg-neutral-950 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {tr('Aan', 'On')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateNotifPref({ [item.key]: false })}
                    className={`px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                      !isEnabled
                        ? 'bg-white text-neutral-950 font-medium'
                        : 'bg-neutral-950 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {tr('Uit', 'Off')}
                  </button>
                </div>
              </div>
            );
          })}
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

      {/* 4. AVG / Privacy & Account verwijderen */}
      <section className="border-t border-neutral-800 pt-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
              {tr('Privacy & AVG-rechten', 'Privacy & GDPR Rights')}
            </div>
            <p className="text-xs text-neutral-400 max-w-2xl leading-relaxed">
              {tr(
                'Op openbare pagina’s wordt je achternaam automatisch afgekort en blijft je e-mailadres verborgen. Lees alle details in onze ',
                'On public pages your surname is automatically abbreviated and your email stays private. Read full details in our '
              )}
              <Link
                href="/privacy"
                className="text-white underline underline-offset-4 hover:text-neutral-300"
              >
                {tr('Privacyverklaring', 'Privacy Policy')}
              </Link>
              .
            </p>
          </div>

          {!confirmDeleteAccount && (
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(true)}
              className="self-start sm:self-auto text-xs border border-neutral-800 hover:border-rose-900 text-neutral-400 hover:text-rose-300 px-3.5 py-2 rounded-sm transition-colors shrink-0"
            >
              {tr('Mijn account verwijderen', 'Delete my account')}
            </button>
          )}
        </div>

        {confirmDeleteAccount && (
          <div className="border border-rose-900/70 bg-rose-950/20 p-5 space-y-4 text-xs">
            <div className="space-y-1">
              <div className="text-rose-200 font-medium">
                {tr(
                  'Weet je zeker dat je jouw P80 Legacy-account definitief wilt verwijderen?',
                  'Are you sure you want to permanently delete your P80 Legacy account?'
                )}
              </div>
              <p className="text-neutral-400 leading-relaxed">
                {tr(
                  'Je e-mailadres, inloggegevens en profielvoorkeuren worden onomkeerbaar gewist uit onze database.',
                  'Your email address, credentials and profile settings will be permanently erased from our database.'
                )}
              </p>
            </div>

            <label className="flex items-start gap-2.5 text-neutral-300 cursor-pointer">
              <input
                type="checkbox"
                checked={removeContributionsOnDelete}
                onChange={(e) => setRemoveContributionsOnDelete(e.target.checked)}
                className="mt-0.5 accent-white"
              />
              <span>
                {tr(
                  "Verwijder ook al mijn eerder geplaatste bezitsperiodes, foto's, verhalen en onderhoudsregels uit het archief.",
                  'Also delete all my previously submitted ownership periods, photos, stories and maintenance records from the archive.'
                )}
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={async () => {
                  setIsDeletingAccount(true);
                  await VolvoStore.deleteMyAccount(removeContributionsOnDelete);
                  setIsDeletingAccount(false);
                  setConfirmDeleteAccount(false);
                  load();
                }}
                className="bg-rose-900 hover:bg-rose-800 text-white font-medium px-4 py-2 rounded-sm transition-colors disabled:opacity-40"
              >
                {isDeletingAccount
                  ? tr('Verwijderen...', 'Deleting...')
                  : tr('Ja, definitief verwijderen', 'Yes, permanently delete')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(false)}
                className="text-neutral-400 hover:text-white px-3 py-2"
              >
                {tr('Annuleren', 'Cancel')}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
