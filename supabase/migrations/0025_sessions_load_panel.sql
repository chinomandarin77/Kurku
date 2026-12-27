-- kurku :: sesiones realizadas (debrief), carga, comentarios por sesión,
--          tipos de evento, plantillas, panel editable y feed de calendario
--
-- Requiere 0022 y 0023. Se puede correr más de una vez.

-- ─── 1. Eventos: más tipos y datos de planificación ────────────────────────
-- training = entrenamiento · regatta = competencia · note = nota (viaje,
-- descanso, indisponible) · injury = lesión · cycle = ciclo (macro/meso)
-- note / injury / cycle pueden durar varios días: una sola fila con ends_at.

alter table events drop constraint if exists events_kind_check;
alter table events add constraint events_kind_check
  check (kind in ('training','regatta','other','note','injury','cycle'));

alter table events add column if not exists planned_minutes integer;
alter table events add column if not exists priority text;
alter table events add column if not exists result text;
alter table events drop constraint if exists events_priority_check;
alter table events add constraint events_priority_check check (priority is null or priority in ('A','B','C'));

-- las lesiones viejas pasan a ser eventos del calendario (una sola vez)
insert into events (team_id, kind, title, starts_at, ends_at, athlete_id, description, all_day)
select i.team_id, 'injury', 'Lesión: ' || i.body_part,
       -- medianoche UTC (la app guarda las fechas como UTC literal), sin
       -- depender de la zona horaria de la sesión que corre la migración
       i.reported_date::timestamp at time zone 'UTC',
       coalesce(i.expected_return, i.reported_date)::timestamp at time zone 'UTC',
       i.athlete_id,
       nullif(concat_ws(E'\n', i.description, i.notes), ''),
       true
from injuries i
where i.status <> 'de_alta'
  and not exists (select 1 from events e where e.kind = 'injury');

-- Lectura de eventos: hasta ahora cualquier miembro del equipo podía leer
-- TODOS los eventos (la app solo los filtraba en pantalla). Con las lesiones
-- y los planes individuales en esta tabla, eso dejaba a un deportista leer la
-- lesión o el plan de un compañero. Ahora el staff ve todo el equipo y el
-- deportista solo lo que le toca: eventos de todo el equipo, los suyos y los
-- de sus grupos (lo mismo que ya mostraba la app).
drop policy if exists ev_read on events;
create policy ev_read on events for select using (
  team_id = my_team_id()
  and (
    is_staff()
    or (athlete_id is null and group_id is null)
    or athlete_id in (select my_athlete_ids())
    or group_id in (
      select gm.group_id from athlete_group_members gm
      where gm.athlete_id in (select my_athlete_ids())
    )
  )
);

-- ─── 2. Sesiones realizadas (debrief del deportista) ───────────────────────
-- Carga de la sesión (Foster) = rpe × duration_min. event_id null = sesión
-- libre que el deportista registra por su cuenta.

create table if not exists session_logs (
  id            uuid primary key default gen_random_uuid(),
  team_id       uuid not null references teams(id) on delete cascade,
  athlete_id    uuid not null references athletes(id) on delete cascade,
  event_id      uuid references events(id) on delete set null,
  log_date      date not null default current_date,
  title         text,
  duration_min  integer check (duration_min is null or (duration_min >= 0 and duration_min <= 1440)),
  rpe           smallint check (rpe is null or (rpe >= 1 and rpe <= 10)),
  feeling       smallint check (feeling is null or (feeling >= 1 and feeling <= 5)),
  notes         text,
  coach_seen_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (event_id, athlete_id)
);
create index if not exists session_logs_athlete_idx on session_logs(athlete_id, log_date desc);
create index if not exists session_logs_team_idx on session_logs(team_id, log_date desc);
alter table session_logs enable row level security;

drop policy if exists sl_read on session_logs;
drop policy if exists sl_own on session_logs;
drop policy if exists sl_staff on session_logs;
create policy sl_read on session_logs for select
  using (team_id = my_team_id() and (is_staff() or athlete_id in (select my_athlete_ids())));
create policy sl_own on session_logs for all
  using (team_id = my_team_id() and athlete_id in (select my_athlete_ids()))
  with check (team_id = my_team_id() and athlete_id in (select my_athlete_ids()));
-- el staff puede marcar "visto" o corregir una sesión de su equipo
create policy sl_staff on session_logs for all
  using (is_staff() and team_id = my_team_id())
  with check (is_staff() and team_id = my_team_id()
              and athlete_id in (select id from athletes where team_id = my_team_id()));

-- ─── 3. Comentarios por sesión (un hilo por evento y deportista) ───────────

create table if not exists event_comments (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references teams(id) on delete cascade,
  event_id   uuid not null references events(id) on delete cascade,
  athlete_id uuid not null references athletes(id) on delete cascade,
  author_id  uuid not null references profiles(id) on delete cascade default auth.uid(),
  body       text not null check (length(body) between 1 and 4000),
  -- de qué lado viene: true = lo escribió el staff, false = el deportista.
  -- Lo pone el trigger de abajo (no se puede falsear desde la app).
  from_staff boolean not null default false,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists event_comments_thread_idx on event_comments(event_id, athlete_id, created_at);
create index if not exists event_comments_team_idx on event_comments(team_id, read_at);
alter table event_comments enable row level security;

drop policy if exists ec_read on event_comments;
drop policy if exists ec_insert on event_comments;
create policy ec_read on event_comments for select
  using (team_id = my_team_id() and (is_staff() or athlete_id in (select my_athlete_ids())));
create policy ec_insert on event_comments for insert
  with check (
    team_id = my_team_id()
    and author_id = auth.uid()
    and (is_staff() or athlete_id in (select my_athlete_ids()))
    and event_id in (select id from events where team_id = my_team_id())
    and athlete_id in (select id from athletes where team_id = my_team_id())
  );

-- de qué lado viene cada comentario (staff o deportista)
create or replace function set_comment_side() returns trigger
  language plpgsql set search_path = public as $$
begin
  new.from_staff := is_staff() and new.athlete_id not in (select my_athlete_ids());
  return new;
end $$;
drop trigger if exists trg_comment_side on event_comments;
create trigger trg_comment_side
  before insert on event_comments
  for each row execute function set_comment_side();

-- marca como leídos los comentarios del OTRO lado en un hilo: el deportista
-- lee lo que escribió el staff, y el staff lee lo que escribió el deportista.
-- (Si un coach abre el hilo, el comentario de otro coach sigue "sin leer"
-- para el deportista, que es a quien iba dirigido.)
create or replace function mark_event_thread_read(p_event_id uuid, p_athlete_id uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare
  v_mine boolean := p_athlete_id in (select my_athlete_ids());
begin
  if not v_mine and not is_staff() then
    return;
  end if;
  update event_comments
     set read_at = now()
   where event_id = p_event_id
     and athlete_id = p_athlete_id
     and team_id = my_team_id()
     and read_at is null
     and from_staff = v_mine;
end $$;

-- ─── 4. Plantillas de eventos ──────────────────────────────────────────────

create table if not exists event_templates (
  id              uuid primary key default gen_random_uuid(),
  team_id         uuid not null references teams(id) on delete cascade,
  title           text not null,
  kind            text not null default 'training',
  plan_type       text,
  description     text,
  location        text,
  planned_minutes integer,
  color           text,
  created_by      uuid references profiles(id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now()
);
create index if not exists event_templates_team_idx on event_templates(team_id);
alter table event_templates enable row level security;
drop policy if exists et_staff on event_templates;
create policy et_staff on event_templates for all
  using (is_staff() and team_id = my_team_id())
  with check (is_staff() and team_id = my_team_id());

-- ─── 5. Panel editable (por persona y equipo) ──────────────────────────────

create table if not exists panel_prefs (
  profile_id uuid not null references profiles(id) on delete cascade default auth.uid(),
  team_id    uuid not null references teams(id) on delete cascade,
  widgets    text[] not null default '{}',   -- tarjetas visibles, en orden
  updated_at timestamptz not null default now(),
  primary key (profile_id, team_id)
);
alter table panel_prefs enable row level security;
drop policy if exists pp_self on panel_prefs;
create policy pp_self on panel_prefs for all
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and team_id = my_team_id());

-- ─── 6. Feed de calendario (Google / Apple Calendar) ───────────────────────

create table if not exists calendar_feeds (
  token      uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade default auth.uid(),
  team_id    uuid not null references teams(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (profile_id, team_id)
);
alter table calendar_feeds enable row level security;
drop policy if exists cf_self on calendar_feeds;
create policy cf_self on calendar_feeds for all
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and team_id = my_team_id());

-- eventos del dueño del token: staff = todo el equipo; deportista = los del
-- equipo, los suyos y los de sus grupos. La llama la ruta pública /api/ical.
create or replace function calendar_feed_events(p_token uuid)
  returns table(id uuid, kind text, title text, starts_at timestamptz, ends_at timestamptz,
                all_day boolean, location text, description text, team_name text)
  language plpgsql stable security definer set search_path = public as $$
declare
  v_profile uuid;
  v_team uuid;
  v_role text;
begin
  select f.profile_id, f.team_id into v_profile, v_team from calendar_feeds f where f.token = p_token;
  if v_profile is null then
    return;
  end if;
  select m.role into v_role from team_members m where m.team_id = v_team and m.profile_id = v_profile;
  if v_role is null then
    return; -- ya no pertenece al equipo
  end if;
  return query
  select e.id, e.kind, e.title, e.starts_at, e.ends_at, e.all_day, e.location, e.description, t.name
  from events e
  join teams t on t.id = e.team_id
  where e.team_id = v_team
    and e.starts_at > now() - interval '60 days'
    and (
      v_role <> 'athlete'
      or (e.athlete_id is null and e.group_id is null)
      or e.athlete_id in (select a.id from athletes a where a.profile_id = v_profile and a.team_id = v_team)
      or e.group_id in (
        select gm.group_id from athlete_group_members gm
        join athletes a on a.id = gm.athlete_id
        where a.profile_id = v_profile and a.team_id = v_team
      )
    )
  order by e.starts_at
  limit 1000;
end $$;
grant execute on function calendar_feed_events(uuid) to anon, authenticated;
