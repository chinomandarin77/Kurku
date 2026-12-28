-- 0030 · Plan físico por semana, archivos por ejercicio y lectura del staff. Idempotente.
--
-- `routines` pasa a ser la "semana tipo": se usa en las semanas sin plan propio.
-- `routine_weeks` guarda el plan de una semana concreta (week_start = lunes), con
-- el mismo formato de `days` que `routines`.

create table if not exists routine_weeks (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references teams(id) on delete cascade,
  athlete_id uuid not null references athletes(id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  days       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (athlete_id, week_start)
);
alter table routine_weeks enable row level security;

drop policy if exists rw_read on routine_weeks;
create policy rw_read on routine_weeks for select using (
  team_id = my_team_id() and (is_staff() or athlete_id in (select my_athlete_ids()))
);
drop policy if exists rw_staff on routine_weeks;
create policy rw_staff on routine_weeks for all
  using (is_staff() and team_id = my_team_id())
  with check (is_staff() and team_id = my_team_id()
              and athlete_id in (select id from athletes where team_id = my_team_id()));

-- El peso levantado se busca por nombre de ejercicio: con un plan distinto cada
-- semana, "el tercero del lunes" ya no es siempre el mismo ejercicio.
alter table exercise_logs add column if not exists exercise_name text;
update exercise_logs l
   set exercise_name = r.days -> l.weekday::text -> 'exercises' -> l.exercise_index::int ->> 'name'
  from routines r
 where r.athlete_id = l.athlete_id and l.exercise_name is null;

-- El staff ve lo que hizo cada deportista de su equipo (antes solo lo veía el deportista).
drop policy if exists ex_logs_staff_read on exercise_logs;
create policy ex_logs_staff_read on exercise_logs for select using (
  is_staff() and athlete_id in (select id from athletes where team_id = my_team_id())
);
drop policy if exists checks_staff_read on routine_checks;
create policy checks_staff_read on routine_checks for select using (
  is_staff() and athlete_id in (select id from athletes where team_id = my_team_id())
);

-- Archivos de los ejercicios: bucket privado, una carpeta por equipo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-files', 'exercise-files', false, 52428800,
        array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm','application/pdf'])
on conflict (id) do nothing;

drop policy if exists "exercise files: lectura del equipo" on storage.objects;
create policy "exercise files: lectura del equipo" on storage.objects for select to authenticated
  using (bucket_id = 'exercise-files' and (storage.foldername(name))[1] = my_team_id()::text);
drop policy if exists "exercise files: subida de staff" on storage.objects;
create policy "exercise files: subida de staff" on storage.objects for insert to authenticated
  with check (bucket_id = 'exercise-files' and is_staff() and (storage.foldername(name))[1] = my_team_id()::text);
