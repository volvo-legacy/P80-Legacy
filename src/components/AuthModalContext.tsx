'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { useLanguage } from '@/i18n/LanguageContext';

type ModalAuthView = 'inloggen' | 'registreren' | 'herstel';

export interface OpenAuthModalOptions {
  initialMode?: 'inloggen' | 'registreren';
  onSuccess?: () => void;
}

interface AuthModalContextValue {
  isOpen: boolean;
  openAuthModal: (options?: OpenAuthModalOptions) => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextValue>({
  isOpen: false,
  openAuthModal: () => {},
  closeAuthModal: () => {},
});

export function useAuthModal() {
  return useContext(AuthModalContext);
}

export function AuthModalProvider({ children }: { children: React.ReactNode }) {
  const { tr, tVal } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<ModalAuthView>('inloggen');
  const onSuccessRef = useRef<(() => void) | undefined>(undefined);

  const [naamInput, setNaamInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [forgotMessage, setForgotMessage] = useState<string | null>(null);

  const openAuthModal = (options?: OpenAuthModalOptions) => {
    setView(options?.initialMode || 'inloggen');
    onSuccessRef.current = options?.onSuccess;
    setAuthError(null);
    setForgotMessage(null);
    setPasswordInput('');
    setIsOpen(true);
  };

  const closeAuthModal = () => {
    setIsOpen(false);
    setAuthError(null);
    setForgotMessage(null);
    setPasswordInput('');
    onSuccessRef.current = undefined;
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setForgotMessage(null);
    setIsSubmitting(true);

    try {
      if (view === 'herstel') {
        const res = await VolvoStore.requestPasswordReset(emailInput);
        if (!res.ok) {
          setAuthError(
            res.error || tr('Kon herstellink niet versturen.', 'Could not send reset link.')
          );
          return;
        }
        setForgotMessage(
          tr(
            `Als er een account bestaat voor ${emailInput}, is er een herstellink verzonden naar je mailbox. Controleer ook je spamfolder.`,
            `If an account exists for ${emailInput}, a reset link has been sent to your inbox. Please check your spam folder too.`
          )
        );
        return;
      }

      if (view === 'registreren') {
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
          setAuthError(res.error || tr('Registreren mislukt.', 'Registration failed.'));
          return;
        }
      } else {
        const res = await VolvoStore.loginUser({
          email: emailInput,
          password: passwordInput,
        });
        if (!res.ok) {
          setAuthError(res.error || tr('Inloggen mislukt.', 'Sign in failed.'));
          return;
        }
      }

      const cb = onSuccessRef.current;
      closeAuthModal();
      if (cb) {
        setTimeout(() => cb(), 50);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthModalContext.Provider value={{ isOpen, openAuthModal, closeAuthModal }}>
      {children}

      {isOpen && (
        <div
          onClick={closeAuthModal}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-neutral-950 border border-neutral-800 w-full max-w-md p-6 sm:p-8 space-y-6 rounded-sm text-neutral-100 shadow-2xl my-8"
          >
            {/* Header + sluitknop */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
                  P80 Legacy Account
                </div>
                <h2 className="text-2xl font-light tracking-tight text-white">
                  {view === 'inloggen'
                    ? tr('Inloggen', 'Sign in')
                    : view === 'registreren'
                    ? tr('Account aanmaken', 'Create account')
                    : tr('Wachtwoord vergeten', 'Forgot password')}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeAuthModal}
                aria-label={tr('Sluiten', 'Close')}
                className="p-1 text-neutral-500 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabwissel tussen Inloggen & Registreren */}
            {view !== 'herstel' && (
              <div className="grid grid-cols-2 border border-neutral-800 rounded-sm overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setView('inloggen');
                    setAuthError(null);
                  }}
                  className={`py-2.5 transition-colors cursor-pointer ${
                    view === 'inloggen'
                      ? 'bg-white text-neutral-950 font-medium'
                      : 'bg-neutral-950 text-neutral-400 hover:text-white'
                  }`}
                >
                  {tr('Inloggen', 'Sign in')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setView('registreren');
                    setAuthError(null);
                  }}
                  className={`py-2.5 transition-colors cursor-pointer ${
                    view === 'registreren'
                      ? 'bg-white text-neutral-950 font-medium'
                      : 'bg-neutral-950 text-neutral-400 hover:text-white'
                  }`}
                >
                  {tr('Registreren', 'Register')}
                </button>
              </div>
            )}

            {view === 'herstel' && forgotMessage ? (
              <div className="space-y-4">
                <p className="text-xs text-emerald-300 border border-emerald-900 bg-emerald-950/40 p-3.5 rounded-sm leading-relaxed">
                  {forgotMessage}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMessage(null);
                    setView('inloggen');
                  }}
                  className="w-full bg-white hover:bg-neutral-200 text-neutral-950 font-medium py-2.5 rounded-sm text-xs transition-colors cursor-pointer"
                >
                  {tr('Terug naar inloggen', 'Back to sign in')}
                </button>
              </div>
            ) : (
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {view === 'herstel' && (
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    {tr(
                      'Vul je e-mailadres in. We sturen je direct een veilige link waarmee je een nieuw wachtwoord kunt instellen.',
                      'Enter your email address. We will send you a secure link to set a new password.'
                    )}
                  </p>
                )}

                {view === 'registreren' && (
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
                      autoFocus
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
                    autoFocus={view !== 'registreren'}
                  />
                </div>

                {view !== 'herstel' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs text-neutral-400">
                        {tr('Wachtwoord', 'Password')}
                        {view === 'registreren'
                          ? tr(' (min. 6 tekens)', ' (min. 6 characters)')
                          : ''}
                      </label>
                      {view === 'inloggen' && (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthError(null);
                            setForgotMessage(null);
                            setView('herstel');
                          }}
                          className="text-xs text-neutral-400 hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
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
                      minLength={view === 'registreren' ? 6 : 1}
                      className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-3.5 py-2.5 rounded-sm text-sm focus:outline-none transition-colors"
                      required
                    />
                  </div>
                )}

                {view === 'registreren' && (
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

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-white hover:bg-neutral-200 text-neutral-950 font-medium py-3 rounded-sm text-sm transition-colors disabled:opacity-40 cursor-pointer"
                >
                  {isSubmitting
                    ? tr('Bezig...', 'Please wait...')
                    : view === 'inloggen'
                    ? tr('Inloggen', 'Sign in')
                    : view === 'registreren'
                    ? tr('Account aanmaken', 'Create account')
                    : tr('Herstellink sturen', 'Send reset link')}
                </button>

                {view === 'herstel' && (
                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        setView('inloggen');
                      }}
                      className="text-xs text-neutral-400 hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
                    >
                      {tr('Terug naar inloggen', 'Back to sign in')}
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </AuthModalContext.Provider>
  );
}
