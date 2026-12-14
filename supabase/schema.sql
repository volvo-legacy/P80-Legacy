-- ==============================================================================
-- P80 Legacy — Supabase Database Schema v1.0
-- "Het digitale levensverhaal van iedere Nederlandse P80 Volvo"
-- ==============================================================================

-- 1. Extensies & Enums
create extension if not exists "uuid-ossp";

-- Rollen conform Blueprint
create type user_role as enum (
  'Gast',
  'Lid',
  'Geverifieerde eigenaar',
  'Moderator'
);

-- Eigendomsverificatie Niveaus
-- Niveau 1: Niet bevestigd
-- Niveau 2: Community bevestigd
-- Niveau 3: Geverifieerd
create type verification_level as enum ('1', '2', '3');

-- Categorieën Modificaties
create type mod_category as enum (
  'Motor',
  'Onderstel',
  'Remmen',
  'Interieur',
  'Exterieur',
  'Audio',
  'Elektronica'
);

-- Onderdelen Onderhoud
create type maintenance_part as enum (
  'Distributieriem',
  'Remmen',
  'Olie',
  'Automaat',
  'Airco',
  'Elektronica',
  'Onderstel',
  'Overig'
);

-- Herstelstatus Schade
create type damage_status as enum (
  'Volledig hersteld',
  'Deels hersteld',
  'Onhersteld'
);

-- ==============================================================================
-- 2. Tabellen
-- ==============================================================================

-- Gebruikersprofielen (gekoppeld aan Supabase Auth)
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique,
  naam text not null,
  rol user_role default 'Lid'::user_role not null,
  lid_sinds text default to_char(now(), 'YYYY') not null,
  volvos_gehad integer default 0,
  fotos_toegevoegd integer default 0,
  verhalen_geschreven integer default 0,
  onderhouds_acties integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Auto's (De hoofdpersoon — nooit willekeurig toegevoegd, gebaseerd op RDW Open Data)
create table public.cars (
  id uuid default uuid_generate_v4() primary key,
  kenteken text not null unique,               -- bv. "LS-NB-44"
  clean_kenteken text not null unique,         -- bv. "LSNB44"
  model text not null,                         -- '850', 'S70', 'V70', 'C70'
  generatie text not null default 'P80',       -- 'P80'
  uitvoering text not null,                    -- bv. "T-5R Estate"
  bouwjaar integer not null,
  kleur text not null,
  kleurcode text,
  motor text not null,
  motorcode text,
  brandstof text default 'Benzine',
  transmissie text default 'Handgeschakeld (5-bak)',
  apk_status text not null,
  apk_geldig_tot date,
  apk_is_geldig boolean default true,
  tellerstand_oordeel text default 'Logisch',
  historie_score integer default 20 not null,  -- 0 - 100%
  hero_image text,
  rdw_data jsonb not null default '{}'::jsonb,
  volgers_aantal integer default 0,
  laatst_bijgewerkt timestamp with time zone default timezone('utc'::text, now()) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Eigenaren (Iedere bekende eigenaar krijgt een vermelding)
create table public.owners (
  id uuid default uuid_generate_v4() primary key,
  car_id uuid references public.cars(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  naam text not null,
  periode text not null,                      -- bv. "2010 - 2015"
  is_huidig boolean default false,
  verificatie_niveau verification_level default '1'::verification_level not null,
  bijdragen_aantal integer default 0,
  opmerking text,
  bewijs_document_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Tijdlijn (Chronologische gebeurtenissen)
create table public.timeline_events (
  id uuid default uuid_generate_v4() primary key,
  car_id uuid references public.cars(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  jaar integer not null,
  datum text not null,
  type text not null,                         -- 'levering', 'eigenaar', 'onderhoud', 'modificatie', 'schade', 'verhaal', 'foto'
  titel text not null,
  omschrijving text not null,
  auteur text not null,
  auteur_rol text,
  badge text,
  kilometerstand integer,
  afbeeldingen text[] default array[]::text[],
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Foto's (Gekoppeld aan jaartallen)
create table public.photos (
  id uuid default uuid_generate_v4() primary key,
  car_id uuid references public.cars(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  jaar integer not null,
  datum text not null,
  titel text not null,
  omschrijving text,
  url text not null,
  toegevoegd_door text not null,
  tijdperk text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Onderhoud (Met km-stand en factuur)
create table public.maintenance (
  id uuid default uuid_generate_v4() primary key,
  car_id uuid references public.cars(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  datum text not null,
  kilometerstand integer not null,
  onderdeel maintenance_part not null,
  omschrijving text not null,
  heeft_factuur boolean default false,
  factuur_referentie text,
  factuur_url text,
  afbeeldingen text[] default array[]::text[],
  toegevoegd_door text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Modificaties (Upgrades en categorieën)
create table public.modifications (
  id uuid default uuid_generate_v4() primary key,
  car_id uuid references public.cars(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  datum text not null,
  categorie mod_category not null,
  titel text not null,
  omschrijving text not null,
  afbeeldingen text[] default array[]::text[],
  toegevoegd_door text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Schade (Datum, omschrijving en herstelstatus)
create table public.damages (
  id uuid default uuid_generate_v4() primary key,
  car_id uuid references public.cars(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  datum text not null,
  omschrijving text not null,
  herstelstatus damage_status default 'Volledig hersteld'::damage_status not null,
  afbeeldingen text[] default array[]::text[],
  toegevoegd_door text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Verhalen (Persoonlijke geschiedenis en anekdotes)
create table public.stories (
  id uuid default uuid_generate_v4() primary key,
  car_id uuid references public.cars(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  datum text not null,
  titel text not null,
  tekst text not null,
  auteur text not null,
  periode text,
  afbeeldingen text[] default array[]::text[],
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Documenten (RDW gegevens, facturen, keuringsrapporten)
create table public.documents (
  id uuid default uuid_generate_v4() primary key,
  car_id uuid references public.cars(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  titel text not null,
  bestand_type text not null,
  bestand_url text not null,
  verificatie_status text default 'In behandeling',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Reacties (Bijdragen / toevoegingen door leden)
create table public.comments (
  id uuid default uuid_generate_v4() primary key,
  car_id uuid references public.cars(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  tekst text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Volgers (Geen sociale volgers, maar gebruikers die een Volvo volgen voor archiefupdates)
create table public.follows (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  car_id uuid references public.cars(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (user_id, car_id)
);

-- Meldingen (Uitsluitend belangrijke feiten over de auto)
create table public.notifications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  car_id uuid references public.cars(id) on delete cascade not null,
  titel text not null,
  bericht text not null,
  type text not null,                         -- 'eigenaar', 'foto', 'onderhoud', 'bijdrage', 'claim'
  gelezen boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Sloopmeldingen (Community-afstreping tegen RDW Open Data voor een nauwkeuriger Overlevingsregister)
create table public.scrapped_vehicles (
  id text primary key,
  kenteken text not null,
  clean_kenteken text not null unique,
  model text not null,                         -- '850', 'S70', 'V70', 'C70'
  handelsbenaming text,
  bouwjaar integer,
  was_apk_geldig boolean default false,
  reden text not null,
  toelichting text,
  jaar integer not null,
  datum text not null,
  gemeld_door text not null,
  bewijs_foto_url text,
  verificatie_status text default 'gemeld' not null, -- 'gemeld', 'geverifieerd'
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ==============================================================================
-- 3. Row Level Security (RLS) Policies
-- ==============================================================================

alter table public.profiles enable row level security;
alter table public.cars enable row level security;
alter table public.owners enable row level security;
alter table public.timeline_events enable row level security;
alter table public.photos enable row level security;
alter table public.maintenance enable row level security;
alter table public.modifications enable row level security;
alter table public.damages enable row level security;
alter table public.stories enable row level security;
alter table public.documents enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.notifications enable row level security;
alter table public.scrapped_vehicles enable row level security;

-- Iedereen (ook Gasten) kan alle auto's en historie publiek bekijken (digitaal archief)
create policy "Publieke inzage archief" on public.cars for select using (true);
create policy "Publieke inzage sloopregister" on public.scrapped_vehicles for select using (true);
create policy "Publieke inzage tijdlijn" on public.timeline_events for select using (true);
create policy "Publieke inzage fotos" on public.photos for select using (true);
create policy "Publieke inzage eigenaren" on public.owners for select using (true);
create policy "Publieke inzage onderhoud" on public.maintenance for select using (true);
create policy "Publieke inzage modificaties" on public.modifications for select using (true);
create policy "Publieke inzage schade" on public.damages for select using (true);
create policy "Publieke inzage verhalen" on public.stories for select using (true);
create policy "Publieke inzage documenten" on public.documents for select using (true);

-- Leden kunnen bijdragen toevoegen
create policy "Leden kunnen fotos toevoegen" on public.photos for insert with check (auth.role() = 'authenticated');
create policy "Leden kunnen onderhoud toevoegen" on public.maintenance for insert with check (auth.role() = 'authenticated');
create policy "Leden kunnen modificaties toevoegen" on public.modifications for insert with check (auth.role() = 'authenticated');
create policy "Leden kunnen schade toevoegen" on public.damages for insert with check (auth.role() = 'authenticated');
create policy "Leden kunnen verhalen toevoegen" on public.stories for insert with check (auth.role() = 'authenticated');
create policy "Leden kunnen auto claimen" on public.owners for insert with check (auth.role() = 'authenticated');
create policy "Leden kunnen volgers registreren" on public.follows for all using (auth.uid() = user_id);
create policy "Leden kunnen eigen meldingen zien" on public.notifications for all using (auth.uid() = user_id);

-- Belangrijke ontwerpkeuze: Geen 'Nieuwe auto toevoegen' knop voor reguliere gebruikers.
-- Auto's worden uitsluitend gesynchroniseerd via RDW service role of beheerder.
create policy "Alleen service role kan autos invoeren" on public.cars for insert with check (auth.role() = 'service_role');
