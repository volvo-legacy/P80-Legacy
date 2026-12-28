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
            'Praktische aanwijzingen om vergeten kentekens terug te vinden bij de RDW, foto’s en swaps nauwkeurig te documenteren, het overlevingsregister te doorgronden en mee te bouwen aan het P80-erfgoed.',
            'Practical guide to retrieve forgotten plates via RDW, accurately document photos and engine swaps, explore the survival register, and preserve P80 heritage.'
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
                  href="https://www.rdw.nl/uw-voertuig-en-uw-gegevens/informatie-over-uw-voertuig/mijn-voertuigen-bekijken"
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
                  'Zoek het kenteken op in P80 Legacy en leg jouw exacte bezitsperiode vast.',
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
                'Hoe claim je het juiste tijdslot (Huidig vs. Voormalig)?',
                'How to claim the right time slot (Current vs. Former)?'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'Vanwege privacywetgeving (AVG) geeft de openbare RDW Open Data geen persoonsnamen vrij, maar wél twee harde ankers: de datum van eerste tenaamstelling in Nederland en de datum van de huidige tenaamstelling.',
                'Due to privacy rules, public RDW Open Data does not disclose names, but it does provide two official anchors: the date of first Dutch registration and the date of current registration.'
              )}
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Rijd je de Volvo nu nog?', 'Do you currently own the Volvo?')}
                </strong>{' '}
                {tr(
                  'kies altijd voor Huidige eigenaar (staat bovenaan in het venster). De bezitsperiode wordt automatisch voor je klaargezet vanaf de officiële RDW-overschrijfdatum tot heden.',
                  'always select Current owner (placed at the top). Your ownership period is automatically preset from your official RDW registration date to present.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Heb je hem in het verleden gereden?', 'Owned it in the past?')}
                </strong>{' '}
                {tr(
                  'kies dan voor Voormalige eigenaar en vul het begin- en eindjaar in. Zo ontstaat er onder het tabblad Eigenaren een hechte chronologische keten van liefhebbers door de jaren heen.',
                  'choose Former owner and enter the start and end years. This builds a rich chronological chain of owners through time.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Direct in je profiel:', 'Instantly in your profile:')}
                </strong>{' '}
                {tr(
                  "al je geclaimde auto's verschijnen direct in je eigen profiel onder Mijn Volvo's, compleet met kentekenplaatje.",
                  'all your claimed cars appear right away in your profile under My Volvos, complete with license plate badges.'
                )}
              </li>
            </ul>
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

        {/* Tip 5: Foto's & Instagram */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              05 · {tr('Foto’s & Media', 'Photos & Media')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                'Batch foto-upload, privacy en openbare Instagram-import',
                'Batch photo uploads, privacy and public Instagram imports'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'Beelden wekken de historie van een P80 pas écht tot leven. P80 Legacy maakt het uploaden zo makkelijk en veilig mogelijk:',
                'Images truly bring the story of a P80 to life. P80 Legacy keeps uploading as seamless and private as possible:'
              )}
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Batch upload (tot 12 foto’s tegelijk):', 'Batch upload (up to 12 photos at once):')}
                </strong>{' '}
                {tr(
                  'sleep direct meerdere foto’s tegelijk in het uploadvenster. Je browser comprimeert ze automatisch naar haarscherpe, lichte WebP-afbeeldingen van circa 250–300 KB.',
                  'drag multiple photos into the upload area at once. Your browser compresses them automatically into sharp, lightweight WebP files around 250–300 KB.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Automatische EXIF & GPS-verwijdering:', 'Automatic EXIF & GPS stripping:')}
                </strong>{' '}
                {tr(
                  'alle gevoelige GPS-locatiecoördinaten en cameragegevens worden vóór het uploaden direct in jouw browser gewist, zodat je privacy gegarandeerd is.',
                  'all sensitive GPS location coordinates and camera metadata are stripped right inside your browser before uploading to ensure privacy.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Instagram-post importeren:', 'Importing Instagram posts:')}
                </strong>{' '}
                {tr(
                  'staat een mooie meeting- of aankoopfoto op een openbare Instagram-pagina? Plak de postlink in het tabblad Instagram en P80 Legacy haalt de foto direct op.',
                  'is a nice meeting or purchase photo published on public Instagram? Paste the post URL in the Instagram tab to import it instantly.'
                )}
              </li>
            </ul>
          </div>
        </article>

        {/* Tip 6: Sloop & Demontage */}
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
                "Het kenteken wordt daarmee direct afgestreept van de overlevingstellers, terwijl eventuele archieffoto's en herinneringen op de auto-pagina zelf bewaard blijven als digitaal monument. Auto’s met een actieve APK kunnen overigens alleen door hun eigen geregistreerde eigenaar als gesloopt worden afgemeld.",
                'The plate is immediately deducted from active survival counts, while any archive photos and memories remain preserved on its car page as a digital memorial. Cars with an active MOT can only be reported scrapped by their verified owner.'
              )}
            </p>
          </div>
        </article>

        {/* Tip 7: APK-Erfgoedkluis */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              07 · {tr('APK-Erfgoedkluis', 'MOT Heritage Vault')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                'Blijvend meerjarig APK-keuringsarchief & aandachtspunten',
                'Permanent multi-year MOT inspection archive & advisories'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'De RDW verwijdert keuringen en aandachtspunten na circa 3 jaar onherroepelijk uit de openbare registers. Zodra een auto bovendien wordt gesloopt of geëxporteerd, wist de RDW alle keuringen direct. P80 Legacy bewaart deze keuringen voor altijd in de eigen cloud-kluis.',
                'Dutch RDW permanently purges inspections and advisories after roughly 3 years. Furthermore, if a car is scrapped or exported, RDW removes all records immediately. P80 Legacy preserves these inspections permanently in its own cloud vault.'
              )}
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Landelijke nulmeting:', 'National baseline:')}
                </strong>{' '}
                {tr(
                  'voor álle ~8.700 gekeurde P80’s in Nederland liggen ruim 23.000 keuringen en aandachtspunten veilig opgeslagen.',
                  'over 23,000 inspections and advisories are safely archived across all ~8,700 tested P80s in the Netherlands.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Groeit jaarlijks mee:', 'Grows year after year:')}
                </strong>{' '}
                {tr(
                  'elke nieuwe APK-keuring wordt automatisch aan het dossier toegevoegd. Oudere keuringen die bij de RDW verdwijnen blijven op P80 Legacy zichtbaar met het label “Bewaard in P80 Archief”.',
                  'every new MOT inspection is automatically appended. Older inspections purged by RDW stay available on P80 Legacy with a “Preserved in P80 Archive” badge.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Aandachtspunten per onderdeel:', 'Advisories by component:')}
                </strong>{' '}
                {tr(
                  'zie direct of een auto eerdere adviespunten had op bijvoorbeeld ashoezen, schokdempers, fuseekogels of olielekkage.',
                  'see immediately whether a car received previous advisories on CV boots, shock absorbers, ball joints or oil leaks.'
                )}
              </li>
            </ul>
          </div>
        </article>

        {/* Tip 8: Modificaties, Tuning & Swaps */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              08 · {tr('Tuning & Swaps', 'Tuning & Swaps')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                'Modificaties, handbak-swaps en V8/T6-ombouwen vastleggen',
                'Logging modifications, manual swaps and V8/T6 builds'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'Klassieke P80’s zijn geliefde projectwagens. Van subtiele OEM+ upgrades tot extreme circuit-builds: je kunt elke technische aanpassing overzichtelijk documenteren.',
                'Classic P80s are celebrated project platforms. From subtle OEM+ upgrades to hardcore track builds: every mechanical modification can be documented.'
              )}
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Onderdelen-categorieën:', 'Part categories:')}
                </strong>{' '}
                {tr(
                  'onder Bijdrage toevoegen → Modificatie kun je upgrades categoriseren op Motor, Onderstel, Remmen, Interieur, Exterieur, Audio of Elektronica.',
                  'under Add contribution → Modification you can categorize upgrades by Engine, Suspension, Brakes, Interior, Exterior, Audio or Electronics.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('6-bakken en motor-swaps (tot 8.500 cc en 1.500 pk):', '6-speeds and engine swaps (up to 8,500 cc and 1,500 hp):')}
                </strong>{' '}
                {tr(
                  'heb je een M66 handgeschakelde 6-bak gemonteerd, een T6-blok of de befaamde 4.4 Yamaha V8 ingebouwd? In de Voertuig-check kun je de cilinderinhoud, het aantal cilinders (4, 5, 6 of 8 cilinders V8) en de versnellingsbak 1-op-1 op maat instellen.',
                  'swapped in an M66 6-speed manual, a T6 twin-turbo inline-six or the legendary 4.4 Yamaha V8? In the Vehicle Check you can configure displacement up to 8,500 cc, cylinder count (4, 5, 6 or 8 cyl V8) and transmission accurately.'
                )}
              </li>
            </ul>
          </div>
        </article>

        {/* Tip 9: Projectauto's */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              09 · {tr('Restauratie', 'Restoration')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                'Een geschorste P80 aanmelden als projectauto in herstel',
                'Registering a SORN / off-road P80 as a restoration project'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'Staat jouw Volvo geschorst in de schuur voor een grondige restauratie of motorswap? Meld hem dan aan als actieve projectauto.',
                'Is your Volvo SORN or resting in a barn for a ground-up restoration or engine swap? Register it as an active project car.'
              )}
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Projectfase en streefjaar:', 'Project phase and target year:')}
                </strong>{' '}
                {tr(
                  'kies de actuele fase (zoals Demontage, Plaatwerk & spuitwerk, of Technisch herstel) en voeg eventueel een streefjaar en werkplaatsfoto toe.',
                  'choose the current phase (e.g. Teardown, Bodywork & paint, or Mechanical overhaul) and optionally add a target year and garage photo.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Beschermd & zichtbaar in het register:', 'Protected & visible in register:')}
                </strong>{' '}
                {tr(
                  'het kenteken krijgt een herkenbare oranje badge in het Overlevingsregister én is direct beschermd tegen onterechte sloopmeldingen door derden.',
                  'the plate gains a distinct amber badge in the Survival Register and is immediately protected against unauthorized scrap reports by third parties.'
                )}
              </li>
            </ul>
          </div>
        </article>

        {/* Tip 10: Register Geverifieerd-teller */}
        <article className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">
              10 · {tr('Community Voortgang', 'Community Progress')}
            </div>
            <h2 className="text-xl font-light text-white">
              {tr(
                'De live Geverifieerd-teller in het Overlevingsregister',
                'The live Verified counter in the Survival Register'
              )}
            </h2>
          </div>

          <div className="md:col-span-8 space-y-4 text-sm text-neutral-300 leading-relaxed">
            <p>
              {tr(
                'Rechtsboven in het Overlevingsregister zie je naast Gevonden, Met APK en Zonder APK het live percentage Geverifieerd op P80 Legacy.',
                'In the top right of the Survival Register you will find the live Verified percentage alongside Total Found, Valid MOT and No MOT.'
              )}
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-neutral-400 border-l border-neutral-800 pl-4">
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Live percentage met twee decimalen:', 'Live two-decimal percentage:')}
                </strong>{' '}
                {tr(
                  'bij elke auto die een eigenaar claimt en controleert, loopt het landelijke percentage direct zichtbaar op.',
                  'each time an owner claims and verifies their car, the national percentage updates in real time.'
                )}
              </li>
              <li>
                ·{' '}
                <strong className="text-neutral-200 font-normal">
                  {tr('Eén-klik filter:', 'One-click filter:')}
                </strong>{' '}
                {tr(
                  'klik op het vakje Geverifieerd om direct alle door de community vastgelegde P80’s te bekijken — inclusief foto’s, verhalen en geverifieerde specificaties.',
                  'click the Verified box to filter down instantly to all community-documented P80s — including photos, stories and verified specs.'
                )}
              </li>
            </ul>
            <div className="pt-2">
              <Link
                href="/register?geverifieerd=true"
                className="inline-flex items-center gap-1.5 text-xs text-white border-b border-white/60 hover:border-white pb-0.5 transition-colors"
              >
                <span>{tr('Bekijk alle geverifieerde P80’s', 'View all verified P80s')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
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
            href="/register"
            className="border border-neutral-800 hover:border-neutral-600 text-neutral-200 hover:text-white px-4 py-2.5 rounded-sm transition-colors"
          >
            {tr('Overlevingsregister', 'Survival Register')}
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
