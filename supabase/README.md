# P80 Legacy — Supabase & Flutter Backend Architectuur (v1.0)

Dit document beschrijft de technische basis van **P80 Legacy** conform Blueprint v1.0.

## 1. Kernfilosofie in de Database

- **De auto is de hoofdpersoon**: Alle tabellen (`timeline_events`, `photos`, `owners`, `maintenance`, `modifications`, `damages`, `stories`, `documents`) refereren direct naar `cars.id`.
- **Geen handmatige auto-invoer door gebruikers**: De tabel `cars` wordt exclusief gevoed en gesynchroniseerd met de open data van het **RDW Voertuigregister** (`opendata.rdw.nl`). Dit voorkomt dubbele auto's, typefouten in kentekens en onbetrouwbare data.
- **Geen sociale netwerk tabellen**: Geen `likes`, geen `friends`. Alleen `follows` (waarbij een gebruiker een auto volgt) en functionele `notifications`.

## 2. Eigendomsverificatie Niveaus

In `owners.verificatie_niveau`:
- **Niveau 1 (Niet bevestigd)**: Iedereen kan een claim plaatsen ter herinnering. Zichtbaar met 'Claim niet bevestigd'.
- **Niveau 2 (Community bevestigd)**: Andere P80 Legacy-gebruikers of eerdere eigenaren herkennen en bevestigen het eigenaarschap.
- **Niveau 3 (Geverifieerd)**: Aangetoond met bewijs (kentekenbewijs, onderhoudsfacturen op naam, historische aankoopnota).

## 3. Rollen

In `profiles.rol`:
1. **Gast**: Kan Volvo's bekijken en zoeken.
2. **Lid**: Kan bijdragen toevoegen, Volvo's volgen, reacties plaatsen.
3. **Geverifieerde eigenaar**: Kan eigendom aantonen en historie aanvullen met verhoogde betrouwbaarheid.
4. **Moderator**: Kan spam verwijderen, dubbele data samenvoegen en conflicten beoordelen.

## 4. Installatie in Supabase

1. Maak een nieuw project aan in [Supabase](https://supabase.com).
2. Open de **SQL Editor** in het Supabase dashboard.
3. Plak de inhoud van `schema.sql` en voer het script uit.
4. Schakel Storage in voor de bucket `p80-legacy-media` (openbaar leesbaar voor foto's en documenten).
