-- 0031 · El deportista solo entra con la invitación de su preparador + sueño y
-- recuperación desde varias fuentes (manual, Intervals.icu, WHOOP). Idempotente.

-- ─── 1. Se cierra el link general del equipo ───────────────────────────────
-- Las funciones se conservan para que un link viejo muestre un mensaje claro.
create or replace function join_team_for_me(p_team_id uuid, p_code uuid) returns uuid
  language plpgsql security definer set search_path = public as $$
begin
  raise exception 'Ahora se entra con una invitación personal. Pídesela a tu preparador.';
end $$;
revoke execute on function join_team_for_me(uuid, uuid) from public, anon;
revoke execute on function team_join_code(boolean) from public, anon, authenticated;

-- ─── 2. La fecha de envío se guarda solo si el correo salió ────────────────
create or replace function set_athlete_invite_email(p_athlete_id uuid, p_email text)
  returns uuid
  language plpgsql security definer set search_path = public as $$
declare v_token uuid;
begin
  if not is_staff() or not exists (select 1 from athletes where id = p_athlete_id and team_id = my_team_id()) then
    raise exception 'Solo el staff del equipo.';
  end if;
  insert into athlete_invites (athlete_id) values (p_athlete_id) on conflict (athlete_id) do nothing;
  update athlete_invites set email = nullif(lower(trim(p_email)), ''), email_sent_at = null
   where athlete_id = p_athlete_id returning token into v_token;
  return v_token;
end $$;

create or replace function mark_athlete_invite_sent(p_athlete_id uuid) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() or not exists (select 1 from athletes where id = p_athlete_id and team_id = my_team_id()) then
    raise exception 'Solo el staff del equipo.';
  end if;
  update athlete_invites set email_sent_at = now() where athlete_id = p_athlete_id;
end $$;
revoke execute on function mark_athlete_invite_sent(uuid) from public, anon;
grant execute on function mark_athlete_invite_sent(uuid) to authenticated;

-- ─── 3. Recuperación diaria, una fila por fuente ───────────────────────────
create table if not exists recovery_daily (
  athlete_id  uuid not null references athletes(id) on delete cascade,
  team_id     uuid not null references teams(id) on delete cascade,
  day         date not null,
  source      text not null check (source in ('manual', 'intervals', 'whoop')),
  sleep_hours numeric check (sleep_hours between 0 and 24),
  sleep_score smallint check (sleep_score between 0 and 100),
  hrv         numeric check (hrv between 0 and 400),        -- VFC (rMSSD, ms)
  resting_hr  smallint check (resting_hr between 20 and 200),
  recovery    smallint check (recovery between 0 and 100),  -- puntaje que da el reloj
  updated_at  timestamptz not null default now(),
  primary key (athlete_id, day, source)
);
create index if not exists recovery_daily_team_day_idx on recovery_daily (team_id, day);
alter table recovery_daily enable row level security;
drop policy if exists rd_read on recovery_daily;
create policy rd_read on recovery_daily for select using (
  team_id = my_team_id() and (is_staff() or athlete_id in (select my_athlete_ids()))
);
drop policy if exists rd_write_own on recovery_daily;
create policy rd_write_own on recovery_daily for all
  using (team_id = my_team_id() and athlete_id in (select my_athlete_ids()))
  with check (team_id = my_team_id() and athlete_id in (select my_athlete_ids()));

-- ─── 4. Conexiones personales (solo las lee su dueño: política integrations_self) ─
alter table integrations add column if not exists whoop_access_token text;
alter table integrations add column if not exists whoop_refresh_token text;
alter table integrations add column if not exists whoop_expires_at timestamptz;
alter table integrations add column if not exists last_error text;

-- ─── 5. El deportista importa sus propios entrenamientos del reloj ─────────
-- (antes solo podía escribir el staff y la sincronización no guardaba nada)
drop policy if exists ts_own_import on training_sessions;
create policy ts_own_import on training_sessions for all
  using (source = 'intervals.icu' and team_id = my_team_id() and athlete_id in (select my_athlete_ids()))
  with check (source = 'intervals.icu' and team_id = my_team_id() and athlete_id in (select my_athlete_ids()));
