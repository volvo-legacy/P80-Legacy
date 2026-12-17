-- ==============================================================================
-- P80 Legacy — Directe Opschoning Meldingen SL-HL-86
-- ==============================================================================

-- 1. Verwijder de 4 mislukte foto-notificaties van vanavond
delete from public.notifications
where id in (
  'notif-1797531999522',
  'notif-1797532024960',
  'notif-1797532081757',
  'notif-1797532416365'
);

-- 2. Verwijder eventuele achtergebleven tijdlijnregels
delete from public.timeline_events
where id in (
  'tl-1797531999520',
  'tl-1797532024958',
  'tl-1797532081754',
  'tl-1797532416361'
);

-- 3. Zet de statistieken van SL-HL-86 exact gelijk aan de 1 echte foto
update public.cars
set statistieken = jsonb_set(
  statistieken,
  '{aantalFotos}',
  (select count(*)::text::jsonb from public.photos where clean_kenteken = 'SLHL86')
)
where clean_kenteken = 'SLHL86';
