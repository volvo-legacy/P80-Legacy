'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Send } from 'lucide-react';
import { VolvoStore } from '@/lib/store';
import { useLanguage } from '@/i18n/LanguageContext';

export default function ContactPage() {
  const { tr } = useLanguage();

  const [naam, setNaam] = useState('');
  const [email, setEmail] = useState('');
  const [bericht, setBericht] = useState('');
  const [honey, setHoney] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const user = VolvoStore.getCurrentUser();
    if (user) {
      if (user.naam) setNaam((prev) => prev || user.naam);
      if (user.email) setEmail((prev) => prev || user.email || '');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanNaam = naam.trim();
    const cleanEmail = email.trim();
    const cleanBericht = bericht.trim();

    if (cleanNaam.length < 2) {
      setErrorMsg(tr('Vul je naam in.', 'Please enter your name.'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg(tr('Vul een geldig e-mailadres in.', 'Please enter a valid email address.'));
      return;
    }
    if (cleanBericht.length < 5) {
      setErrorMsg(tr('Schrijf een kort bericht.', 'Please enter a message.'));
      return;
    }

    setIsSubmitting(true);

    try {
      const apiRes = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          naam: cleanNaam,
          email: cleanEmail,
          bericht: cleanBericht,
          _honey: honey,
        }),
      });

      const apiData = (await apiRes.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        emailSentViaServer?: boolean;
      };

      if (!apiRes.ok) {
        setErrorMsg(
          apiData.error ||
            tr(
              'Versturen mislukt. Probeer het opnieuw of mail naar info@p80legacy.nl.',
              'Failed to send. Please try again or email info@p80legacy.nl.'
            )
        );
        setIsSubmitting(false);
        return;
      }

      // Stuur direct door per e-mail naar info@p80legacy.nl wanneer geen server-mailer actief is
      if (!apiData.emailSentViaServer && !honey) {
        try {
          await fetch('https://formsubmit.co/ajax/info@p80legacy.nl', {
            method: 'POST',
            referrerPolicy: 'origin',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              Naam: cleanNaam,
              email: cleanEmail,
              Bericht: cleanBericht,
              _subject: `Nieuw bericht via P80 Legacy — ${cleanNaam}`,
              _template: 'table',
              _captcha: 'false',
            }),
          });
        } catch {
          // Zelfs als de browser een adblocker gebruikt staat het bericht al veilig opgeslagen in /api/contact
        }
      }

      setSubmitted(true);
      setBericht('');
    } catch {
      setErrorMsg(
        tr(
          'Netwerkfout bij het versturen. Probeer het opnieuw of mail rechtstreeks naar info@p80legacy.nl.',
          'Network error while sending. Please try again or email info@p80legacy.nl directly.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10 flex-1 w-full">
      <div className="space-y-4 border-b border-neutral-800 pb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{tr('Terug naar overzicht', 'Back to overview')}</span>
        </Link>

        <div className="space-y-2">
          <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
            {tr('Contact', 'Contact')}
          </div>
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            {tr('Stuur ons een bericht', 'Send us a message')}
          </h1>
          <p className="text-sm text-neutral-400 leading-relaxed">
            {tr(
              'Heb je een vraag over het P80-archief, een correctie bij een kenteken of een verzoek? Vul hieronder je gegevens in en we reageren zo snel mogelijk.',
              'Have a question about the P80 archive, a license plate correction or a request? Fill in your details below and we will get back to you as soon as possible.'
            )}
          </p>
        </div>
      </div>

      {submitted ? (
        <div className="border border-neutral-800 bg-neutral-900/40 p-8 sm:p-10 rounded-sm space-y-5">
          <div className="flex items-center gap-3 text-white">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <h2 className="text-lg font-medium">
              {tr('Bedankt voor je bericht!', 'Thank you for your message!')}
            </h2>
          </div>
          <p className="text-sm text-neutral-300 leading-relaxed">
            {tr(
              'Je bericht is goed ontvangen en doorgestuurd naar ons team. Indien nodig nemen we via het opgegeven e-mailadres contact met je op.',
              'Your message has been received and forwarded to our team. Where needed, we will reply to the email address you provided.'
            )}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="border border-neutral-700 hover:border-white text-neutral-200 hover:text-white px-4 py-2 rounded-sm transition-colors"
            >
              {tr('Nog een bericht sturen', 'Send another message')}
            </button>
            <Link href="/" className="text-neutral-400 hover:text-white transition-colors">
              {tr('Terug naar voorpagina', 'Return to homepage')}
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Verborgen honeypot tegen bots */}
          <input
            type="text"
            name="_honey"
            value={honey}
            onChange={(e) => setHoney(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            className="hidden"
            aria-hidden="true"
          />

          <div className="space-y-2">
            <label htmlFor="contact-naam" className="block text-xs text-neutral-400">
              {tr('Naam', 'Name')}
            </label>
            <input
              id="contact-naam"
              type="text"
              required
              value={naam}
              onChange={(e) => setNaam(e.target.value)}
              placeholder={tr('Je naam', 'Your name')}
              className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-4 py-3 rounded-sm text-sm focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="contact-email" className="block text-xs text-neutral-400">
              {tr('E-mailadres', 'Email address')}
            </label>
            <input
              id="contact-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={tr('naam@voorbeeld.nl', 'name@example.com')}
              className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-4 py-3 rounded-sm text-sm focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="contact-bericht" className="block text-xs text-neutral-400">
              {tr('Bericht', 'Message')}
            </label>
            <textarea
              id="contact-bericht"
              required
              rows={6}
              value={bericht}
              onChange={(e) => setBericht(e.target.value)}
              placeholder={tr('Schrijf hier je bericht...', 'Write your message here...')}
              className="w-full bg-neutral-900 border border-neutral-800 focus:border-white text-white px-4 py-3 rounded-sm text-sm focus:outline-none transition-colors resize-y"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-300 border border-rose-900 bg-rose-950/40 px-4 py-3 rounded-sm">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-6 py-3 rounded-sm text-xs transition-colors disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {isSubmitting
                  ? tr('Bezig met versturen...', 'Sending...')
                  : tr('Bericht versturen', 'Send message')}
              </span>
            </button>

            <span className="text-xs text-neutral-500">
              {tr('Of mail direct naar ', 'Or email directly: ')}
              <a
                href="mailto:info@p80legacy.nl"
                className="text-neutral-300 hover:text-white underline underline-offset-4"
              >
                info@p80legacy.nl
              </a>
            </span>
          </div>
        </form>
      )}
    </div>
  );
}
