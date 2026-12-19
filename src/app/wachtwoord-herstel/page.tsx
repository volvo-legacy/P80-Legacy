'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Lock, KeyRound } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { useLanguage } from '@/i18n/LanguageContext';

export default function WachtwoordHerstelPage() {
  const { tr } = useLanguage();
  const router = useRouter();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 6) {
      setErrorMsg(
        tr(
          'Kies een wachtwoord van minimaal 6 tekens.',
          'Please choose a password with at least 6 characters.'
        )
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg(
        tr('De wachtwoorden komen niet overeen.', 'The passwords do not match.')
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await VolvoStore.resetPasswordWithToken(password);
      if (!res.ok) {
        setErrorMsg(
          res.error ||
            tr(
              'Kon wachtwoord niet bijwerken. Vraag eventueel opnieuw een herstellink aan.',
              'Could not update password. Please request a new reset link if needed.'
            )
        );
        setIsSubmitting(false);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/profiel');
      }, 2500);
    } catch {
      setErrorMsg(
        tr(
          'Er is een onverwachte fout opgetreden.',
          'An unexpected error occurred.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 sm:py-24 space-y-8 flex-1 w-full">
      <div className="space-y-4">
        <Link
          href="/profiel"
          className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{tr('Terug naar inloggen', 'Back to sign in')}</span>
        </Link>

        <div className="space-y-1.5">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
            {tr('Accountbeveiliging', 'Account security')}
          </div>
          <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-white flex items-center gap-2.5">
            <KeyRound className="w-6 h-6 text-neutral-300" />
            <span>{tr('Nieuw wachtwoord instellen', 'Set new password')}</span>
          </h1>
          <p className="text-xs text-neutral-400 leading-relaxed">
            {tr(
              'Voer hieronder je nieuwe wachtwoord in voor je P80 Legacy account.',
              'Enter your new password for your P80 Legacy account below.'
            )}
          </p>
        </div>
      </div>

      {success ? (
        <div className="border border-neutral-800 bg-neutral-900/50 p-6 rounded-sm space-y-4">
          <div className="flex items-center gap-2.5 text-white">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2 className="text-sm font-medium">
              {tr('Wachtwoord succesvol gewijzigd!', 'Password successfully updated!')}
            </h2>
          </div>
          <p className="text-xs text-neutral-300 leading-relaxed">
            {tr(
              'Je kunt nu inloggen met je nieuwe wachtwoord. Je wordt automatisch doorgestuurd naar de inlogpagina...',
              'You can now sign in with your new password. Redirecting to sign in...'
            )}
          </p>
          <div className="pt-2">
            <Link
              href="/profiel"
              className="inline-flex items-center bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2 rounded-sm text-xs transition-colors"
            >
              {tr('Direct inloggen', 'Sign in now')}
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs text-neutral-400">
              {tr('Nieuw wachtwoord (min. 6 tekens)', 'New password (min. 6 chars)')}
            </label>
            <div className="relative">
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="••••••••"
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2.5 rounded-sm text-sm focus:outline-none transition-colors pr-10"
              />
              <Lock className="w-4 h-4 text-neutral-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-neutral-400">
              {tr('Bevestig nieuw wachtwoord', 'Confirm new password')}
            </label>
            <div className="relative">
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="••••••••"
                className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2.5 rounded-sm text-sm focus:outline-none transition-colors pr-10"
              />
              <Lock className="w-4 h-4 text-neutral-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-300 border border-rose-900 bg-rose-950/40 px-3 py-2 rounded-sm">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-white hover:bg-neutral-200 text-neutral-950 font-medium py-2.5 rounded-sm text-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting
              ? tr('Wachtwoord bijwerken...', 'Updating password...')
              : tr('Wachtwoord opslaan', 'Save password')}
          </button>
        </form>
      )}
    </div>
  );
}
