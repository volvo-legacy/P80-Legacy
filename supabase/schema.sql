-- ==============================================================================
-- P80 Legacy — Volledige Cloud Synchronisatie Upgrade (v2.0)
-- Voer dit script éénmalig uit in de Supabase SQL Editor (https://supabase.com)
-- veilige upgrade bovenop schema v1.0; behoudt bestaande auth-accounts & profielen.
-- ==============================================================================

create extension if not exists "uuid-ossp";

-- 1. Enums aanmaken indien ze nog niet bestaan
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type user_role as enum ('Gast', 'Lid', 'Geverifieerde eigenaar', 'Moderator');
  end if;
end $$;

-- 2. Gebruikersprofielen (gekoppeld aan Supabase Auth) + uitbreidingen
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text unique,
  naam text not null,
  rol user_role default 'Lid'::user_role not null,
  lid_sinds text default to_char(now(), 'YYYY') not null,
  volvos_gehad integer default 0 not null,
  fotos_toegevoegd integer default 0 not null,
  verhalen_geschreven integer default 0 not null,
  onderhouds_acties integer default 0 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles
  add column if not exists gevolgde_kentekens text[] default array[]::text[] not null;

alter table public.profiles
  add column if not exists gelezen_melding_ids text[] default array[]::text[] not null;

alter table public.profiles
  add column if not exists thema text default 'dark' not null;

-- Automatisch profiel aanmaken bij elk nieuw geregistreerd Supabase Auth account
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, naam, lid_sinds)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(trim(new.raw_user_meta_data->>'naam'), ''), split_part(new.email, '@', 1)),
    to_char(coalesce(new.created_at, now()), 'YYYY')
  )
  on conflict (id) do update
    set email = excluded.email,
        naam = coalesce(nullif(public.profiles.naam, ''), excluded.naam);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill alle reeds aangemaakte accounts in auth.users naar public.profiles
insert into public.profiles (id, email, naam, lid_sinds)
select
  u.id,
  lower(u.email),
  coalesce(nullif(trim(u.raw_user_meta_data->>'naam'), ''), split_part(u.email, '@', 1)),
  to_char(coalesce(u.created_at, now()), 'YYYY')
from auth.users u
where u.email is not null
on conflict (id) do nothing;

-- 3. Oude v1 tabellen (met ongebruikte uuid-foreign-keys) opschonen zodat alle velden 1-op-1 matchen
drop table if exists public.follows cascade;
drop table if exists public.comments cascade;
drop table if exists public.documents cascade;
drop table if exists public.notifications cascade;
drop table if exists public.stories cascade;
drop table if exists public.damages cascade;
drop table if exists public.modifications cascade;
drop table if exists public.maintenance cascade;
drop table if exists public.photos cascade;
drop table if exists public.timeline_events cascade;
drop table if exists public.owners cascade;
drop table if exists public.cars cascade;

-- 4. Auto-archief (cars)
create table public.cars (
  clean_kenteken text primary key,
  kenteken text not null,
  model text not null,
  generatie text not null default 'P80',
  uitvoering text not null,
  bouwjaar integer not null,
  kleur text not null,
  kleurcode text,
  rdw_kleur text,
  p80_kleur_code text,
  is_rdw_register_only boolean default false not null,
  specs_geverifieerd_door_eigenaar boolean default false not null,
  motor text not null,
  motorcode text,
  motor_type text default 'Atmosferisch' not null,
  aandrijving text default 'FWD' not null,
  speciale_editie text default 'Classic',
  brandstof text default 'Benzine' not null,
  transmissie text default 'Niet geregistreerd' not null,
  apk_status text not null,
  apk_geldig_tot text default '' not null,
  apk_is_geldig boolean default true not null,
  tellerstand_oordeel text default 'Geen oordeel' not null,
  historie_score integer default 30 not null,
  hero_image text default '' not null,
  rdw_gegevens jsonb not null default '{}'::jsonb,
  statistieken jsonb not null default '{}'::jsonb,
  volgers_aantal integer default 0 not null,
  laatst_bijgewerkt text default 'RDW Open Data' not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5. Eigendomsclaims (owners)
create table public.owners (
  id text primary key,
  car_kenteken text not null,
  clean_kenteken text not null,
  user_id text,
  user_email text,
  naam text not null,
  periode text not null,
  is_huidig boolean default false not null,
  slot_type text,
  verificatie_niveau integer default 1 not null,
  verificatie_label text default 'Niet bevestigd' not null,
  bijdragen_aantal integer default 1 not null,
  opmerking text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
create index if not exists idx_owners_clean_kenteken on public.owners(clean_kenteken);
create index if not exists idx_owners_user_email on public.owners(lower(user_email));

-- 6. Tijdlijn (timeline_events)
create table public.timeline_events (
  id text primary key,
  car_kenteken text not null,
  clean_kenteken text not null,
  jaar integer not null,
  datum text not null,
  type text not null,
  titel text not null,
  omschrijving text not null,
  auteur text not null,
  auteur_rol text,
  badge text,
  kilometerstand integer,
  afbeeldingen text[] default array[]::text[],
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
create index if not exists idx_timeline_clean_kenteken on public.timeline_events(clean_kenteken);

-- 7. Foto's (photos)
create table public.photos (
  id text primary key,
  car_kenteken text not null,
  clean_kenteken text not null,
  user_id text,
  user_email text,
  jaar integer not null,
  datum text not null,
  titel text not null,
  omschrijving text default '' not null,
  url text not null,
  toegevoegd_door text not null,
  tijdperk text default '' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
create index if not exists idx_photos_clean_kenteken on public.photos(clean_kenteken);
create index if not exists idx_photos_user_email on public.photos(lower(user_email));

-- 8. Onderhoud (maintenance)
create table public.maintenance (
  id text primary key,
  car_kenteken text not null,
  clean_kenteken text not null,
  user_id text,
  user_email text,
  datum text not null,
  kilometerstand integer not null,
  onderdeel text not null,
  omschrijving text not null,
  heeft_factuur boolean default false not null,
  factuur_referentie text,
  afbeeldingen text[] default array[]::text[],
  toegevoegd_door text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
create index if not exists idx_maint_clean_kenteken on public.maintenance(clean_kenteken);
create index if not exists idx_maint_user_email on public.maintenance(lower(user_email));

-- 9. Modificaties (modifications)
create table public.modifications (
  id text primary key,
  car_kenteken text not null,
  clean_kenteken text not null,
  user_id text,
  user_email text,
  datum text not null,
  categorie text not null,
  titel text not null,
  omschrijving text not null,
  afbeeldingen text[] default array[]::text[],
  toegevoegd_door text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
create index if not exists idx_mods_clean_kenteken on public.modifications(clean_kenteken);

-- 10. Schadehistorie (damages)
create table public.damages (
  id text primary key,
  car_kenteken text not null,
  clean_kenteken text not null,
  user_id text,
  user_email text,
  datum text not null,
  omschrijving text not null,
  herstelstatus text default 'Volledig hersteld' not null,
  afbeeldingen text[] default array[]::text[],
  toegevoegd_door text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
create index if not exists idx_damages_clean_kenteken on public.damages(clean_kenteken);

-- 11. Verhalen (stories)
create table public.stories (
  id text primary key,
  car_kenteken text not null,
  clean_kenteken text not null,
  user_id text,
  user_email text,
  datum text not null,
  titel text not null,
  tekst text not null,
  auteur text not null,
  periode text,
  afbeeldingen text[] default array[]::text[],
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
create index if not exists idx_stories_clean_kenteken on public.stories(clean_kenteken);
create index if not exists idx_stories_user_email on public.stories(lower(user_email));

-- 12. Sloopregister (scrapped_vehicles)
create table if not exists public.scrapped_vehicles (
  id text primary key,
  kenteken text not null,
  clean_kenteken text not null unique,
  model text not null,
  handelsbenaming text,
  bouwjaar integer,
  was_apk_geldig boolean default false,
  reden text not null,
  toelichting text,
  jaar integer not null,
  datum text not null,
  gemeld_door text not null,
  bewijs_foto_url text,
  verificatie_status text default 'gemeld' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 13. Projectauto's in herstel (project_vehicles)
create table if not exists public.project_vehicles (
  id text primary key,
  kenteken text not null,
  clean_kenteken text not null unique,
  user_id text,
  user_email text,
  model text not null,
  handelsbenaming text,
  bouwjaar integer,
  fase text not null,
  streefjaar integer,
  toelichting text,
  jaar integer not null,
  datum text not null,
  gemeld_door text not null,
  project_foto_url text,
  verificatie_status text default 'gemeld' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 14. Archiefmeldingen (notifications)
create table public.notifications (
  id text primary key,
  kenteken text not null,
  clean_kenteken text not null,
  auto_model text not null,
  titel text not null,
  bericht text not null,
  tijd text not null,
  type text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ==============================================================================
-- 15. Row Level Security (RLS) & Policies voor volledige Cloud Sync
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
alter table public.scrapped_vehicles enable row level security;
alter table public.project_vehicles enable row level security;
alter table public.notifications enable row level security;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles',
    'cars',
    'owners',
    'timeline_events',
    'photos',
    'maintenance',
    'modifications',
    'damages',
    'stories',
    'scrapped_vehicles',
    'project_vehicles',
    'notifications'
  ]
  loop
    execute format('drop policy if exists "p80_cloud_select" on public.%I', tbl);
    execute format('drop policy if exists "p80_cloud_insert" on public.%I', tbl);
    execute format('drop policy if exists "p80_cloud_update" on public.%I', tbl);
    execute format('drop policy if exists "p80_cloud_delete" on public.%I', tbl);

    execute format('create policy "p80_cloud_select" on public.%I for select to anon, authenticated using (true)', tbl);
    execute format('create policy "p80_cloud_insert" on public.%I for insert to anon, authenticated with check (true)', tbl);
    execute format('create policy "p80_cloud_update" on public.%I for update to anon, authenticated using (true) with check (true)', tbl);
    execute format('create policy "p80_cloud_delete" on public.%I for delete to anon, authenticated using (true)', tbl);
  end loop;
end $$;

-- ==============================================================================
-- 16. Storage Bucket & Upload Policies (p80-legacy-media)
-- ==============================================================================

insert into storage.buckets (id, name, public)
values ('p80-legacy-media', 'p80-legacy-media', true)
on conflict (id) do update set public = true;

drop policy if exists "p80_media_public_read" on storage.objects;
drop policy if exists "p80_media_public_insert" on storage.objects;
drop policy if exists "p80_media_public_update" on storage.objects;
drop policy if exists "p80_media_public_delete" on storage.objects;

create policy "p80_media_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'p80-legacy-media');

create policy "p80_media_public_insert"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'p80-legacy-media');

create policy "p80_media_public_update"
  on storage.objects for update
  to anon, authenticated
  using (bucket_id = 'p80-legacy-media')
  with check (bucket_id = 'p80-legacy-media');

create policy "p80_media_public_delete"
  on storage.objects for delete
  to anon, authenticated
  using (bucket_id = 'p80-legacy-media');
