-- 0026 · Resumen semanal con IA (con consentimiento del deportista) y correo de invitación
-- Idempotente.

-- ─── 1. Consentimiento del deportista para usar IA con sus datos ───────────
create table if not exists athlete_ai_consent (
  athlete_id uuid primary key references athletes(id) on delete cascade,
  granted    boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table athlete_ai_consent enable row level security;

drop policy if exists aic_read on athlete_ai_consent;
create policy aic_read on athlete_ai_consent for select using (
  athlete_id in (select my_athlete_ids())
  or (is_staff() and athlete_id in (select id from athletes where team_id = my_team_id()))
);
drop policy if exists aic_own_insert on athlete_ai_consent;
create policy aic_own_insert on athlete_ai_consent for insert
  with check (athlete_id in (select my_athlete_ids()));
drop policy if exists aic_own_update on athlete_ai_consent;
create policy aic_own_update on athlete_ai_consent for update
  using (athlete_id in (select my_athlete_ids()))
  with check (athlete_id in (select my_athlete_ids()));

-- ─── 2. Resúmenes semanales (solo staff del equipo) ────────────────────────
create table if not exists weekly_summaries (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references teams(id) on delete cascade,
  athlete_id uuid not null references athletes(id) on delete cascade,
  week_start date not null,
  summary    text not null,
  model      text,
  created_at timestamptz not null default now(),
  unique (athlete_id, week_start)
);
create index if not exists weekly_summaries_athlete_idx on weekly_summaries(athlete_id, week_start desc);
alter table weekly_summaries enable row level security;

drop policy if exists ws_staff on weekly_summaries;
create policy ws_staff on weekly_summaries for all
  using (is_staff() and team_id = my_team_id())
  with check (is_staff() and team_id = my_team_id()
              and athlete_id in (select id from athletes where team_id = my_team_id()));

-- ─── 3. Correo del deportista en su invitación (privado: solo staff) ───────
alter table athlete_invites add column if not exists email text;
alter table athlete_invites add column if not exists email_sent_at timestamptz;

create or replace function set_athlete_invite_email(p_athlete_id uuid, p_email text)
  returns uuid
  language plpgsql security definer set search_path = public as $$
declare
  v_token uuid;
begin
  if not is_staff() or not exists (select 1 from athletes where id = p_athlete_id and team_id = my_team_id()) then
    raise exception 'Solo el staff del equipo.';
  end if;
  insert into athlete_invites (athlete_id) values (p_athlete_id) on conflict (athlete_id) do nothing;
  update athlete_invites
     set email = nullif(lower(trim(p_email)), ''),
         email_sent_at = case when p_email is null then email_sent_at else now() end
   where athlete_id = p_athlete_id
   returning token into v_token;
  return v_token;
end $$;
revoke execute on function set_athlete_invite_email(uuid, text) from public, anon;
grant execute on function set_athlete_invite_email(uuid, text) to authenticated;
