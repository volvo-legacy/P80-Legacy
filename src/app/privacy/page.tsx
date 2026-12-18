'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

export default function PrivacyPage() {
  const { tr } = useLanguage();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12 flex-1 w-full">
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
            {tr('AVG / GDPR · Privacybeleid', 'GDPR · Privacy Policy')}
          </div>
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            {tr('Privacyverklaring P80 Legacy', 'Privacy Policy — P80 Legacy')}
          </h1>
          <p className="text-xs text-neutral-500">
            {tr('Laatst bijgewerkt: december 2026', 'Last updated: December 2026')}
          </p>
        </div>
      </div>

      <div className="space-y-10 text-sm text-neutral-300 leading-relaxed">
        {/* 1. Verantwoordelijke */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-medium text-white">
            {tr('1. Wie wij zijn & contactgegevens', '1. Controller & Contact Details')}
          </h2>
          <p>
            {tr(
              'P80 Legacy (bereikbaar via p80legacy.nl) is een onafhankelijk Nederlands liefhebbersarchief voor klassieke Volvo’s op het P80-platform (Volvo 850, S70, V70 en C70 van de eerste generatie). Wij gaan zorgvuldig om met jouw persoonsgegevens conform de Algemene Verordening Gegevensbescherming (AVG).',
              'P80 Legacy (accessible at p80legacy.nl) is an independent Dutch enthusiast archive dedicated to classic Volvos built on the P80 platform (Volvo 850, S70, V70 and first-generation C70). We process personal data carefully in accordance with the European General Data Protection Regulation (GDPR).'
            )}
          </p>
          <p>
            {tr('Vragen, inzage- of verwijderverzoeken kun je richten aan:', 'Questions or privacy requests can be sent to:')}{' '}
            <a
              href="mailto:info@p80legacy.nl"
              className="text-white underline underline-offset-4 font-mono"
            >
              info@p80legacy.nl
            </a>{' '}
            {tr('of via het ', 'or via the ')}
            <Link href="/contact" className="text-white underline underline-offset-4">
              {tr('contactformulier', 'contact form')}
            </Link>
            .
          </p>
        </section>

        {/* 2. Welke gegevens */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-medium text-white">
            {tr('2. Welke gegevens wij verwerken en waarom', '2. What Data We Process and Why')}
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-neutral-300">
            <li>
              <strong className="text-white">
                {tr('Accountgegevens (e-mailadres, wachtwoord & naam):', 'Account details (email, password & name):')}
              </strong>{' '}
              {tr(
                'Uitsluitend om in te kunnen loggen, jouw bijdragen aan jouw profiel te koppelen en misbruik of anonieme spam te voorkomen. Wachtwoorden worden versleuteld opgeslagen. Op openbare pagina’s wordt je achternaam automatisch afgekort (bijv. “Dirk D.”) zodat je niet via zoekmachines of sociale media herleidbaar bent; je e-mailadres is nooit openbaar zichtbaar.',
                'Used strictly to sign in, link contributions to your profile and prevent abuse. Passwords are stored encrypted. On public pages your surname is automatically abbreviated (e.g. “Dirk D.”) and your email address is never publicly exposed.'
              )}
            </li>
            <li>
              <strong className="text-white">
                {tr('Vrijwillige archiefbijdragen:', 'Voluntary archive contributions:')}
              </strong>{' '}
              {tr(
                'Bezitsperiodes, foto’s, onderhoudsnotities, modificaties en verhalen die je zelf actief toevoegt op basis van jouw toestemming.',
                'Ownership periods, photos, maintenance notes, modifications and stories that you actively submit based on your consent.'
              )}
            </li>
            <li>
              <strong className="text-white">
                {tr('Voorkeursinstellingen:', 'Preference settings:')}
              </strong>{' '}
              {tr(
                'Taalkeuze (NL/EN), weergavethema (Wit/Zwart) en jouw lijst met gevolgde kentekens.',
                'Language preference (NL/EN), display theme (White/Black) and your list of followed license plates.'
              )}
            </li>
          </ul>
        </section>

        {/* 3. RDW & Kentekens */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-medium text-white">
            {tr('3. RDW Open Data & Nederlandse kentekens', '3. Dutch RDW Open Data & License Plates')}
          </h2>
          <p>
            {tr(
              'Technische basisgegevens van voertuigen (zoals handelsbenaming, bouwjaar, cilinderinhoud, kleur en APK-vervaldatum) zijn afkomstig uit het openbare overheidsregister van de RDW (opendata.rdw.nl). Deze open data bevat géén namen of adressen van eigenaren.',
              'Technical vehicle specifications (model, build year, displacement, color and MOT expiry) originate from the public Dutch government register (opendata.rdw.nl), which contains no owner names or addresses.'
            )}
          </p>
          <p>
            {tr(
              'Ben jij de huidige houder van een kenteken en staan er op de autopagina door eerdere gebruikers geplaatste foto’s of persoonlijke teksten waar je bezwaar tegen hebt? Stuur een e-mail naar info@p80legacy.nl; wij beoordelen en verwijderen persoonlijke uitingen kosteloos en spoedig.',
              'Are you the current registered keeper of a vehicle and do you object to user-submitted photos or personal stories on its page? Email info@p80legacy.nl and we will promptly review and remove personal content.'
            )}
          </p>
        </section>

        {/* 4. Foto's & EXIF */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-medium text-white">
            {tr('4. Foto’s, locatieprivacy (EXIF) & documenten', '4. Photos, Location Privacy (EXIF) & Documents')}
          </h2>
          <p>
            {tr(
              'Om te voorkomen dat het woon- of stallingsadres van een klassieker via fotobestanden te achterhalen is, verwijdert P80 Legacy bij het uploaden automatisch alle verborgen EXIF- en GPS-locatiegegevens uit foto’s voordat deze worden opgeslagen.',
              'To protect the home or storage location of classic cars, P80 Legacy automatically strips all hidden EXIF and GPS location metadata from uploaded photos before storage.'
            )}
          </p>
          <p>
            {tr(
              'Let er bij het uploaden van foto’s of onderhoudsdocumenten zelf op dat er geen gezichten van derden, privébrieven, huisnummers of NAW-/bankgegevens op facturen zichtbaar zijn.',
              'When uploading photos or service records, please ensure no faces of third parties, house numbers or personal names/addresses/IBANs on invoices are visible.'
            )}
          </p>
        </section>

        {/* 5. Geen trackingcookies */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-medium text-white">
            {tr('5. Geen trackingcookies of advertentieprofielen', '5. No Tracking Cookies or Ad Profiling')}
          </h2>
          <p>
            {tr(
              'P80 Legacy maakt géén gebruik van advertentiecookies, trackingpixels of doorverkoop van gegevens aan derden. Wij gebruiken uitsluitend strikt noodzakelijke functionele opslag in je browser om je inlogsessie, taal en thema te onthouden.',
              'P80 Legacy uses zero advertising cookies, tracking pixels or data brokers. We only use strictly necessary functional storage to keep you signed in and remember your language and theme.'
            )}
          </p>
        </section>

        {/* 6. Verwerkers & opslag */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-medium text-white">
            {tr('6. Opslag binnen de EU & beveiliging', '6. EU Data Storage & Security')}
          </h2>
          <p>
            {tr(
              'Onze database, authenticatie en media-opslag zijn ondergebracht bij Supabase in de Europese Unie (regio Frankfurt, Duitsland) en de webapplicatie wordt versleuteld (HTTPS/TLS) geserveerd via Vercel. Toegang tot accountgegevens is afgeschermd met Row Level Security (RLS).',
              'Our database, authentication and media storage are hosted on Supabase within the European Union (Frankfurt, Germany) and served over encrypted HTTPS/TLS via Vercel, protected by Row Level Security (RLS).'
            )}
          </p>
        </section>

        {/* 7. Rechten & Account verwijderen */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-medium text-white">
            {tr('7. Jouw rechten: inzage, correctie en vergetelheid', '7. Your Rights: Access, Rectification & Erasure')}
          </h2>
          <p>
            {tr(
              'Onder de AVG heb je altijd het recht om je gegevens in te zien, aan te passen of volledig te wissen:',
              'Under the GDPR you have the right to view, edit or permanently erase your personal data at any time:'
            )}
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-neutral-300">
            <li>
              {tr(
                'Via je Profielpagina (/profiel) kun je zelf je naam wijzigen, geplaatste foto’s, verhalen, onderhoudsregels en bezitsperiodes verwijderen, én met één druk op de knop je volledige account opheffen.',
                'On your Profile page (/profiel) you can edit your name, delete any of your submitted photos, stories, maintenance records or ownership periods, and permanently delete your entire account.'
              )}
            </li>
            <li>
              {tr(
                'Daarnaast kun je altijd een e-mail sturen naar info@p80legacy.nl. Wij reageren uiterlijk binnen 30 dagen. Ook heb je het recht een klacht in te dienen bij de Autoriteit Persoonsgegevens (autoriteitpersoonsgegevens.nl).',
                'You can also email info@p80legacy.nl at any time (response within 30 days), or lodge a complaint with the Dutch Data Protection Authority (autoriteitpersoonsgegevens.nl).'
              )}
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
