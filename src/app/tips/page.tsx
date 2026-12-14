'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

export default function TipsPage() {
  const { tr } = useLanguage();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-14 flex-1 w-full">
      {/* 1. Kopsectie */}
      <header className="space-y-3 border-b border-neutral-800 pb-8">
        <div className="text-xs uppercase tracking-[0.16em] text-neutral-500">
          {tr('Handleiding', 'Guide')}
        </div>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-light tracking-tight text-white">
          {tr('Tips voor onderzoek & het archief', 'Research tips & archive guide')}
        </h1>
        <p className="text-sm sm:text-base text-neutral-400 max-w-2xl leading-relaxed">
          {tr(
            'Praktische aanwijzingen om vergeten kentekens en voormalige bezitsdatums terug te halen bij de RDW, een oude Volvo terug te vinden en bij te dragen aan het archief.',
            'Practical tips to retrieve forgotten Dutch license plates and ownership dates via RDW, track down a former Volvo, and document its history accurately.'
          )}
        </p>
      </header>

      {/* 2. Artikelen / Tips */}
      <div className="divide-y divide-neutral-800 border-b border-neutral-800">
        {/* Tip 1 */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              01 · {tr('Mijn RDW', 'My RDW')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                'Je eigen kentekenhistorie gratis opvragen bij de RDW',
                'Retrieve your own license plate history for free at RDW'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'Weet je het exacte kenteken niet meer van een Volvo 850, S70, V70 of C70 die jaren geleden op jouw naam heeft gestaan? Via het gratis burgerportaal van de RDW kun je jouw eigen voertuigverleden tot 9 jaar terug direct inzien, en voor oudere voertuigen een overzicht aanvragen.',
                'Forgot the exact license plate of a Volvo 850, S70, V70 or C70 registered in your name years ago? Through the official Dutch RDW citizen portal you can inspect your vehicle ownership history up to 9 years back for free, or request an older archive extract.'
              )}
            </p>
            <ol className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                1. {tr('Ga naar ', 'Visit ')}
                <a
                  href="https://www.rdw.nl/particulier/voertuigen/beheren/mijn-voertuigen-bekijken"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white underline underline-offset-4 decoration-neutral-600 hover:decoration-white"
                >
                  {tr('rdw.nl (Mijn voertuigen bekijken)', 'rdw.nl (My vehicles portal)')}
                </a>
                {tr(' en log in met DigiD.', ' and sign in with DigiD.')}
              </li>
              <li>
                2. {tr('Open het overzicht ', 'Open the section ')}
                <strong className="text-neutral-200 font-normal">
                  {tr(
                    'Voertuigen die op uw naam hebben gestaan',
                    'Vehicles formerly registered in your name'
                  )}
                </strong>
                .
              </li>
              <li>
                3. {tr('Noteer het kenteken en de exacte ', 'Note down the license plate and exact ')}
                <strong className="text-neutral-200 font-normal">
                  {tr('datum van tenaamstelling tot vrijwaring', 'registration and discharge dates')}
                </strong>
                .
              </li>
              <li>
                4.{' '}
                {tr(
                  'Zoek het kenteken op in P80 Legacy en vul die exacte periode in bij jouw eigendomsclaim.',
                  'Look up the license plate in P80 Legacy and enter that exact period in your ownership claim.'
                )}
              </li>
            </ol>
          </div>
        </article>

        {/* Tip 2 */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              02 · {tr('Opsporing', 'Tracking')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                'Een oude P80 terugvinden als je alleen een deel van het kenteken weet',
                'Finding a former P80 when you only know part of the plate'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'Heb je nog een oude foto waarop slechts twee of vier tekens van de kentekenplaat leesbaar zijn, of weet je alleen nog de kleur, motor en het bouwjaar? Gebruik dan de combinatiefilters van het Overlevingsregister.',
                'Do you have an old photo showing only two or four characters of the license plate, or do you only remember the color, engine and build year? Combine the filters in the Survival Register to narrow it down.'
              )}
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Deelkenteken zoeken:', 'Partial plate search:')}
                </strong>{' '}
                {tr(
                  'typ in de zoekbalk van het register bijvoorbeeld alleen ',
                  'type just a partial sequence such as '
                )}
                <span className="font-mono text-neutral-200">SP-HF</span> {tr('of', 'or')}{' '}
                <span className="font-mono text-neutral-200">JZBH</span>{' '}
                {tr("om alle matchende P80's te filteren.", 'into the register search bar.')}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Combineren op kenmerken:', 'Combine specifications:')}
                </strong>{' '}
                {tr(
                  "selecteer model, carrosserie, kleur, motorinhoud, versnellingsbak en het bouwjaar om een grote lijst terug te brengen tot een handvol auto's.",
                  'filter by model, body style, color, engine, transmission and build year to narrow thousands of cars down to a handful.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Origineel NL vs. Import:', 'Original Dutch vs. Import:')}
                </strong>{' '}
                {tr(
                  'weet je zeker dat de auto destijds nieuw in Nederland is geleverd? Zet het herkomstfilter op ',
                  'if the car was delivered new in the Netherlands, set the origin filter to '
                )}
                <em>{tr('Orig. NL', 'Orig. NL')}</em>.
              </li>
            </ul>
            <div className="pt-1">
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 text-xs text-white border-b border-white/60 hover:border-white pb-0.5 transition-colors"
              >
                <span>{tr('Open het Overlevingsregister', 'Open the Survival Register')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </article>

        {/* Tip 3 */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              03 · {tr('Eigendom & Tijdslots', 'Ownership & Time Slots')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                'Hoe werken de RDW-tijdslots onder Eigenaren?',
                'How do RDW ownership time slots work?'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'Vanwege privacywetgeving (AVG) geeft de openbare RDW Open Data geen persoonsnamen of tussenliggende overschrijfdatums vrij, maar wél twee harde ijkpunten: de datum van ',
                'Due to GDPR privacy rules, public RDW Open Data does not disclose personal names or intermediate transfer dates, but it does provide two official anchors: the date of '
              )}
              <strong className="text-white font-normal">
                {tr('eerste tenaamstelling in Nederland', 'first registration in the Netherlands')}
              </strong>{' '}
              {tr('en de startdatum van de ', 'and the start date of the ')}
              <strong className="text-white font-normal">
                {tr('huidige tenaamstelling', 'current registration')}
              </strong>
              .
            </p>
            <p className="text-neutral-400">
              {tr(
                "Op elke auto-pagina zet P80 Legacy daarom automatisch open tijdslots klaar voor de 1e eigenaar en de huidige eigenaar. Heb jij de auto in een tussenliggende periode gehad? Kies dan onder het tabblad Eigenaren voor Tussenperiode claimen om jouw bezitsjaren toe te voegen aan de chronologische keten. In jouw profiel vind je al je geclaimde Volvo's terug onder het vak Geclaimde Volvo's.",
                'On every car page, P80 Legacy automatically prepares open slots for the 1st Dutch owner and the current owner. Owned the car in between? Choose Claim intermediate period under the Owners tab to add your years to the chronological chain. All your claimed cars appear under Claimed Volvos on your profile.'
              )}
            </p>
          </div>
        </article>

        {/* Tip 4: Voertuig-check */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              04 · {tr('Voertuig-check', 'Vehicle Check')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                'RDW-gegevens bevestigen of corrigeren bij het claimen',
                'Confirming or correcting RDW specifications when claiming'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'De RDW registreert bij veel klassieke Volvo’s summiere of algemene gegevens — zoals alleen S70 of C70 zonder R of T5, een ontbrekende versnellingsbak bij import, of basiskleur Bruin bij een auto in Saffron Pearl. Onze P80-decoder leidt via de typegoedkeuring en motorcode al zoveel mogelijk automatisch af, maar jij kent de auto het best.',
                'For many classic Volvos, RDW records only generic fields — such as just S70 or C70 without R or T5, a missing transmission on imports, or base color Brown for Saffron Pearl. Our P80 decoder already derives as much as possible from EU type-approval and engine codes, but as an owner you know the car best.'
              )}
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Stap 2 bij het claimen:', 'Step 2 when claiming:')}
                </strong>{' '}
                {tr(
                  'zodra je een tijdslot claimt, doorloop je een losse Voertuig-check. Hier kun je model, carrosserie, bouwjaar, uitvoering, speciale editie (R, T-5R, T5, XC), motor + motorcode + pk’s, versnellingsbak, aandrijving (FWD/AWD) en de exacte 3-cijferige Volvo-lakcode (of een eigen/overgespoten kleur) controleren en waar nodig direct aanpassen.',
                  'whenever you claim an ownership slot, you complete a dedicated Vehicle Check. There you can review and, if needed, edit the model, body style, build year, trim, special edition (R, T-5R, T5, XC), engine + engine code + horsepower, transmission, drivetrain (FWD/AWD), and the exact 3-digit Volvo paint code (or custom respray color).'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Ook achteraf te wijzigen:', 'Editable anytime afterwards:')}
                </strong>{' '}
                {tr(
                  'is de auto al geclaimd, heb je een handbak-swap gedaan of heb je later de lakcode onder de motorkap afgelezen? Gebruik op de auto-pagina de knop Gegevens controleren / wijzigen of onder het tabblad Historie & RDW de optie Klopt er iets niet? Gegevens controleren / aanpassen.',
                  'already claimed the car, performed a manual gearbox swap, or checked the paint plate under the hood later on? Use the Verify / edit specs button on the car page or under the History & RDW tab.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Direct leidend in het register:', 'Immediately authoritative in the register:')}
                </strong>{' '}
                {tr(
                  'zodra je de check bevestigt, krijgt het paspoort de vermelding Gegevens bevestigd en overschrijven de gecontroleerde specificaties de ruwe RDW-regel — zodat de auto ook in de filters van het Overlevingsregister direct op de juiste uitvoering, versnellingsbak en kleur naar voren komt.',
                  'once confirmed, the vehicle passport displays Specs verified and your confirmed specs override the raw RDW row — ensuring the car also appears under the right trim, gearbox and color filters in the Survival Register.'
                )}
              </li>
            </ul>
          </div>
        </article>

        {/* Tip 5 */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              05 · {tr('Beeld & Facturen', 'Photos & Invoices')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                "Oude foto's, onderhoud en lakcodes documenteren",
                'Documenting period photos, maintenance and paint codes'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'De waarde van een voertuigdossier groeit naarmate meerdere eigenaren hun stukje geschiedenis aanvullen:',
                'A vehicle dossier grows more valuable as multiple owners contribute their part of its history:'
              )}
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr("Jaartallen bij foto's:", 'Photo years:')}
                </strong>{' '}
                {tr(
                  'vul bij het uploaden van een oude vakantiefoto of aankoopfoto het daadwerkelijke opnamejaar in (bijv. 1999 of 2006), zodat de tijdlijn en het fotoarchief chronologisch kloppen.',
                  'when uploading an old holiday or purchase photo, enter the actual year it was taken (e.g. 1999 or 2006) so the timeline and photo archive stay in chronological order.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Volvo lak- en motorcode op het typeplaatje:', 'Volvo VIN & paint plate under the hood:')}
                </strong>{' '}
                {tr(
                  'onder de motorkap (boven de koplamp op het schutbord/slotplaat) staat op het aluminium Volvo-typeplaatje de driecijferige kleurcode — bijv. ',
                  'under the hood (above the headlight on the slam panel / firewall) the aluminum Volvo plate lists the 3-digit paint code — e.g. '
                )}
                <span className="font-mono text-neutral-200">607</span> (Cream Yellow),{' '}
                <span className="font-mono text-neutral-200">435</span> (Saffron Pearl),{' '}
                <span className="font-mono text-neutral-200">441</span> (Laser Blue){' '}
                {tr('of', 'or')} <span className="font-mono text-neutral-200">421</span> (Dark Olive
                Pearl). {tr('Leg deze direct vast via de Voertuig-check.', 'Record it directly via the Vehicle Check.')}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Groot onderhoud vastleggen:', 'Major maintenance records:')}
                </strong>{' '}
                {tr(
                  'noteer bij ingrepen zoals een distributieriem, PCV-carterventilatie of koppeling de kilometerstand en eventuele specialist/factuurreferentie.',
                  'for major jobs such as timing belt, PCV breather system or clutch replacement, include the mileage and specialist or invoice reference.'
                )}
              </li>
            </ul>
          </div>
        </article>

        {/* Tip 6 */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              06 · {tr('Zuiver Register', 'Accurate Register')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                "Gedemonteerde of gesloopte auto's afstrepen",
                'Reporting dismantled or scrapped cars'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                "Veel P80's die in eigen beheer als donorauto voor onderdelen zijn gedemonteerd staan nog jarenlang geschorst in de ruwe RDW-cijfers. Weet je zeker dat een kenteken inmiddels volledig is gedemonteerd of gesloopt? Gebruik dan de knop Gesloopt? in het Overlevingsregister of op de auto-pagina.",
                'Many P80s dismantled privately as parts donors remain SORN/suspended in raw RDW figures for years. Sure a license plate has been completely dismantled or scrapped? Use the Scrapped? button in the Survival Register or on the car page.'
              )}
            </p>
            <p className="text-neutral-400">
              {tr(
                "Het kenteken wordt daarmee direct afgestreept van de overlevingstellers, terwijl eventuele archieffoto's en herinneringen op de auto-pagina zelf bewaard blijven als digitaal monument.",
                'The plate is immediately deducted from active survival counts, while any archive photos and memories remain preserved on its car page as a digital memorial.'
              )}
            </p>
          </div>
        </article>
      </div>

      {/* 3. Snelle startknoppen onderaan */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs">
        <span className="text-neutral-500">
          {tr('Direct aan de slag met een kenteken?', 'Ready to look up a license plate?')}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/zoeken"
            className="border border-neutral-800 hover:border-neutral-600 text-neutral-200 hover:text-white px-4 py-2.5 rounded-sm transition-colors"
          >
            {tr('Kenteken zoeken', 'Search plate')}
          </Link>
          <Link
            href="/profiel"
            className="bg-white hover:bg-neutral-200 text-neutral-950 font-medium px-4 py-2.5 rounded-sm transition-colors"
          >
            {tr('Account & Profiel', 'Account & Profile')}
          </Link>
        </div>
      </div>
    </div>
  );
}
