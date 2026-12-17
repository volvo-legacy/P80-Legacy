-- ==============================================================================
-- P80 Legacy — AVG / GDPR Privacy & Database Beveiligingsupgrade (v3.0)
-- Voer dit script uit in de Supabase SQL Editor NADAT je SUPABASE_SERVICE_ROLE_KEY
-- (jouw Supabase "Secret key") hebt toegevoegd aan Vercel Environment Variables.
-- ==============================================================================

-- 1. Zorg dat de kolom 'thema' op profiles aanwezig is
alter table public.profiles
  add column if not exists thema text default 'light' not null;

-- 2. Koppel reeds ingevulde user_email waarden automatisch aan hun UUID user_id
update public.owners o
set user_id = p.id::text
from public.profiles p
where o.user_id is null
  and o.user_email is not null
  and lower(o.user_email) = lower(p.email);

update public.photos ph
set user_id = p.id::text
from public.profiles p
where ph.user_id is null
  and ph.user_email is not null
  and lower(ph.user_email) = lower(p.email);

update public.stories s
set user_id = p.id::text
from public.profiles p
where s.user_id is null
  and s.user_email is not null
  and lower(s.user_email) = lower(p.email);

update public.maintenance m
set user_id = p.id::text
from public.profiles p
where m.user_id is null
  and m.user_email is not null
  and lower(m.user_email) = lower(p.email);

update public.project_vehicles pv
set user_id = p.id::text
from public.profiles p
where pv.user_id is null
  and pv.user_email is not null
  and lower(pv.user_email) = lower(p.email);

-- 3. Breid de auth-trigger uit zodat vooraf gekoppelde claims/foto's direct op user_id matchen bij registratie
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  norm_email text;
begin
  norm_email := lower(trim(new.email));

  insert into public.profiles (id, email, naam, lid_sinds)
  values (
    new.id,
    norm_email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'naam'), ''), split_part(norm_email, '@', 1)),
    to_char(coalesce(new.created_at, now()), 'YYYY')
  )
  on conflict (id) do update
    set email = excluded.email,
        naam = coalesce(nullif(public.profiles.naam, ''), excluded.naam);

  -- Koppel eventuele eerder door admin op e-mail klaargezette claims en bijdragen direct aan dit nieuwe account
  update public.owners set user_id = new.id::text where user_id is null and lower(user_email) = norm_email;
  update public.photos set user_id = new.id::text where user_id is null and lower(user_email) = norm_email;
  update public.stories set user_id = new.id::text where user_id is null and lower(user_email) = norm_email;
  update public.maintenance set user_id = new.id::text where user_id is null and lower(user_email) = norm_email;
  update public.project_vehicles set user_id = new.id::text where user_id is null and lower(user_email) = norm_email;

  return new;
end;
$$;

-- 4. AVG Art. 17 (Recht op vergetelheid): laat een ingelogd lid veilig zijn eigen account wissen
create or replace function public.delete_my_account(remove_contributions boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
begin
  uid := auth.uid();
  if uid is null then
    raise exception 'Niet ingelogd';
  end if;

  if remove_contributions then
    delete from public.owners where user_id = uid::text;
    delete from public.photos where user_id = uid::text;
    delete from public.stories where user_id = uid::text;
    delete from public.maintenance where user_id = uid::text;
    delete from public.modifications where user_id = uid::text;
    delete from public.damages where user_id = uid::text;
    delete from public.project_vehicles where user_id = uid::text;
  else
    -- Anonimiseer achterblijvende archiefbijdragen zodat ze niet meer naar dit account of e-mailadres verwijzen
    update public.owners set user_id = null, user_email = null where user_id = uid::text;
    update public.photos set user_id = null, user_email = null where user_id = uid::text;
    update public.stories set user_id = null, user_email = null where user_id = uid::text;
    update public.maintenance set user_id = null, user_email = null where user_id = uid::text;
    update public.modifications set user_id = null, user_email = null where user_id = uid::text;
    update public.damages set user_id = null, user_email = null where user_id = uid::text;
    update public.project_vehicles set user_id = null, user_email = null where user_id = uid::text;
  end if;

  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;

grant execute on function public.delete_my_account(boolean) to authenticated;

-- 5. Scherm kolom 'user_email' op publieke tabellen volledig af voor publieke & browser-queries
--    (Alleen de beveiligde /api/admin/data server-route met service_role kan e-mailadressen lezen)
revoke select on public.owners from anon, authenticated;
grant select (id, car_kenteken, clean_kenteken, user_id, naam, periode, is_huidig, slot_type, verificatie_niveau, verificatie_label, bijdragen_aantal, opmerking, created_at)
  on public.owners to anon, authenticated;

revoke select on public.photos from anon, authenticated;
grant select (id, car_kenteken, clean_kenteken, user_id, jaar, datum, titel, omschrijving, url, toegevoegd_door, tijdperk, created_at)
  on public.photos to anon, authenticated;

revoke select on public.maintenance from anon, authenticated;
grant select (id, car_kenteken, clean_kenteken, user_id, datum, kilometerstand, onderdeel, omschrijving, heeft_factuur, factuur_referentie, afbeeldingen, toegevoegd_door, created_at)
  on public.maintenance to anon, authenticated;

revoke select on public.modifications from anon, authenticated;
grant select (id, car_kenteken, clean_kenteken, user_id, datum, categorie, titel, omschrijving, afbeeldingen, toegevoegd_door, created_at)
  on public.modifications to anon, authenticated;

revoke select on public.damages from anon, authenticated;
grant select (id, car_kenteken, clean_kenteken, user_id, datum, omschrijving, herstelstatus, afbeeldingen, toegevoegd_door, created_at)
  on public.damages to anon, authenticated;

revoke select on public.stories from anon, authenticated;
grant select (id, car_kenteken, clean_kenteken, user_id, datum, titel, tekst, auteur, periode, afbeeldingen, created_at)
  on public.stories to anon, authenticated;

revoke select on public.project_vehicles from anon, authenticated;
grant select (id, kenteken, clean_kenteken, user_id, model, handelsbenaming,bouwjaar, fase, streefjaar, toelichting, jaar, datum, gemeld_door, project_foto_url, verificatie_status, created_at)
  on public.project_vehicles to anon, authenticated;

-- Kort reeds bestaande volledige achternamen in publieke tabellen af naar "Voornaam A."
update public.owners
set naam = split_part(trim(naam), ' ', 1) || ' ' || upper(left(split_part(trim(naam), ' ', 2), 1)) || '.'
where trim(naam) like '% %' and right(trim(naam), 1) <> '.';

-- 6. Strikte Row Level Security (RLS) Policies

-- A. PROFILES: Alleen het ingelogde lid zélf mag zijn eigen profiel lezen en bijwerken!
drop policy if exists "p80_cloud_select" on public.profiles;
drop policy if exists "p80_cloud_insert" on public.profiles;
drop policy if exists "p80_cloud_update" on public.profiles;
drop policy if exists "p80_cloud_delete" on public.profiles;
drop policy if exists "p80_profiles_own_select" on public.profiles;
drop policy if exists "p80_profiles_own_insert" on public.profiles;
drop policy if exists "p80_profiles_own_update" on public.profiles;
drop policy if exists "p80_profiles_own_delete" on public.profiles;

create policy "p80_profiles_own_select"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create policy "p80_profiles_own_insert"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "p80_profiles_own_update"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "p80_profiles_own_delete"
  on public.profiles for delete
  to authenticated
  using (auth.uid() = id);

-- B. BIJDRAGE-TABELLEN MET USER_ID: Publiek leesbaar (zonder user_email!),
--    invoeren alleen door ingelogde leden, wijzigen/wissen alleen door de eigenaar zelf.
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'owners',
    'photos',
    'maintenance',
    'modifications',
    'damages',
    'stories',
    'project_vehicles'
  ]
  loop
    execute format('drop policy if exists "p80_cloud_select" on public.%I', tbl);
    execute format('drop policy if exists "p80_cloud_insert" on public.%I', tbl);
    execute format('drop policy if exists "p80_cloud_update" on public.%I', tbl);
    execute format('drop policy if exists "p80_cloud_delete" on public.%I', tbl);
    execute format('drop policy if exists "p80_avg_select" on public.%I', tbl);
    execute format('drop policy if exists "p80_avg_insert" on public.%I', tbl);
    execute format('drop policy if exists "p80_avg_update" on public.%I', tbl);
    execute format('drop policy if exists "p80_avg_delete" on public.%I', tbl);

    execute format('create policy "p80_avg_select" on public.%I for select to anon, authenticated using (true)', tbl);
    execute format('create policy "p80_avg_insert" on public.%I for insert to authenticated with check (true)', tbl);
    execute format('create policy "p80_avg_update" on public.%I for update to authenticated using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text)', tbl);
    execute format('create policy "p80_avg_delete" on public.%I for delete to authenticated using (user_id = auth.uid()::text)', tbl);
  end loop;
end $$;

-- C. CARS: RDW-voertuigen kunnen door bezoekers ingeladen worden en door leden bijgewerkt worden;
--    verwijderen kan uitsluitend door de beheerder (service_role).
drop policy if exists "p80_cloud_select" on public.cars;
drop policy if exists "p80_cloud_insert" on public.cars;
drop policy if exists "p80_cloud_update" on public.cars;
drop policy if exists "p80_cloud_delete" on public.cars;
drop policy if exists "p80_avg_cars_select" on public.cars;
drop policy if exists "p80_avg_cars_insert" on public.cars;
drop policy if exists "p80_avg_cars_update" on public.cars;

create policy "p80_avg_cars_select" on public.cars for select to anon, authenticated using (true);
create policy "p80_avg_cars_insert" on public.cars for insert to anon, authenticated with check (true);
create policy "p80_avg_cars_update" on public.cars for update to anon, authenticated using (true) with check (true);

-- D. TIMELINE, MELDINGEN & SLOOPREGISTER: Publiek leesbaar, schrijven alleen door ingelogde leden
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'timeline_events',
    'notifications',
    'scrapped_vehicles'
  ]
  loop
    execute format('drop policy if exists "p80_cloud_select" on public.%I', tbl);
    execute format('drop policy if exists "p80_cloud_insert" on public.%I', tbl);
    execute format('drop policy if exists "p80_cloud_update" on public.%I', tbl);
    execute format('drop policy if exists "p80_cloud_delete" on public.%I', tbl);
    execute format('drop policy if exists "p80_avg_select" on public.%I', tbl);
    execute format('drop policy if exists "p80_avg_insert" on public.%I', tbl);
    execute format('drop policy if exists "p80_avg_update" on public.%I', tbl);

    execute format('create policy "p80_avg_select" on public.%I for select to anon, authenticated using (true)', tbl);
    execute format('create policy "p80_avg_insert" on public.%I for insert to authenticated with check (true)', tbl);
    execute format('create policy "p80_avg_update" on public.%I for update to authenticated using (true) with check (true)', tbl);
  end loop;
end $$;

-- E. STORAGE (p80-legacy-media): Publiek leesbaar, uploaden alleen door ingelogde leden
drop policy if exists "p80_media_public_insert" on storage.objects;
drop policy if exists "p80_media_public_update" on storage.objects;
drop policy if exists "p80_media_public_delete" on storage.objects;
drop policy if exists "p80_media_auth_insert" on storage.objects;

create policy "p80_media_auth_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'p80-legacy-media');
