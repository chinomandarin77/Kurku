-- kurku :: formularios del coach, grupos de deportistas e invitación personal
--
-- Requiere 0022_team_members.sql. Se puede correr más de una vez.
--
-- 1) Formularios: el coach arma sus preguntas, elige a quién se le asigna
--    (todo el equipo o algunos deportistas) y qué días; el deportista lo
--    responde cada uno de esos días, como un entrenamiento más.
-- 2) Grupos: subgrupos de deportistas dentro del equipo (ej. "ILCA 6",
--    "Juveniles"). Un evento del calendario puede ser para el equipo, un
--    grupo o un deportista.
-- 3) Invitación personal: el coach crea la ficha del deportista y le manda
--    un link único; al entrar, la cuenta queda vinculada a ESA ficha (con
--    su historial), en vez de crear una ficha nueva.

-- ─── 1. Formularios ────────────────────────────────────────────────────────

-- questions: [{ id, type, label, required?, min?, max?, options? }]
--   type: 'scale' (min..max) | 'number' | 'text' | 'choice' (options) | 'yesno'
create table if not exists forms (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references teams(id) on delete cascade,
  title       text not null,
  description text,
  questions   jsonb not null default '[]'::jsonb,
  assign_all  boolean not null default true,
  weekdays    smallint[] not null default '{0,1,2,3,4,5,6}', -- 0 = domingo
  active      boolean not null default true,
  created_by  uuid references profiles(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists forms_team_idx on forms(team_id);

create table if not exists form_assignments (
  form_id    uuid not null references forms(id) on delete cascade,
  athlete_id uuid not null references athletes(id) on delete cascade,
  primary key (form_id, athlete_id)
);

create table if not exists form_responses (
  id            uuid primary key default gen_random_uuid(),
  form_id       uuid not null references forms(id) on delete cascade,
  team_id       uuid not null references teams(id) on delete cascade,
  athlete_id    uuid not null references athletes(id) on delete cascade,
  response_date date not null default current_date,
  answers       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (form_id, athlete_id, response_date)
);
create index if not exists form_responses_athlete_idx on form_responses(athlete_id, response_date desc);

alter table forms enable row level security;
alter table form_assignments enable row level security;
alter table form_responses enable row level security;

drop policy if exists forms_read on forms;
drop policy if exists forms_write on forms;
create policy forms_read  on forms for select using (team_id = my_team_id());
create policy forms_write on forms for all
  using (is_staff() and team_id = my_team_id())
  with check (is_staff() and team_id = my_team_id());

drop policy if exists fa_read on form_assignments;
drop policy if exists fa_write on form_assignments;
create policy fa_read on form_assignments for select
  using (form_id in (select id from forms where team_id = my_team_id()));
create policy fa_write on form_assignments for all
  using (is_staff() and form_id in (select id from forms where team_id = my_team_id()))
  with check (
    is_staff()
    and form_id in (select id from forms where team_id = my_team_id())
    and athlete_id in (select id from athletes where team_id = my_team_id())
  );

-- respuestas: el staff ve todas las del equipo; el deportista, las suyas
drop policy if exists fr_read on form_responses;
drop policy if exists fr_write_own on form_responses;
drop policy if exists fr_delete_staff on form_responses;
create policy fr_read on form_responses for select
  using (team_id = my_team_id() and (is_staff() or athlete_id in (select my_athlete_ids())));
-- solo el propio deportista responde, y solo formularios de su equipo
create policy fr_write_own on form_responses for all
  using (team_id = my_team_id() and athlete_id in (select my_athlete_ids()))
  with check (
    team_id = my_team_id()
    and athlete_id in (select my_athlete_ids())
    and form_id in (select id from forms where team_id = my_team_id())
  );
create policy fr_delete_staff on form_responses for delete
  using (is_staff() and team_id = my_team_id());

-- ─── 2. Grupos ─────────────────────────────────────────────────────────────

create table if not exists athlete_groups (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references teams(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now()
);
create index if not exists athlete_groups_team_idx on athlete_groups(team_id);

create table if not exists athlete_group_members (
  group_id   uuid not null references athlete_groups(id) on delete cascade,
  athlete_id uuid not null references athletes(id) on delete cascade,
  primary key (group_id, athlete_id)
);

alter table athlete_groups enable row level security;
alter table athlete_group_members enable row level security;

drop policy if exists ag_read on athlete_groups;
drop policy if exists ag_write on athlete_groups;
create policy ag_read  on athlete_groups for select using (team_id = my_team_id());
create policy ag_write on athlete_groups for all
  using (is_staff() and team_id = my_team_id())
  with check (is_staff() and team_id = my_team_id());

drop policy if exists agm_read on athlete_group_members;
drop policy if exists agm_write on athlete_group_members;
create policy agm_read on athlete_group_members for select
  using (group_id in (select id from athlete_groups where team_id = my_team_id()));
create policy agm_write on athlete_group_members for all
  using (is_staff() and group_id in (select id from athlete_groups where team_id = my_team_id()))
  with check (
    is_staff()
    and group_id in (select id from athlete_groups where team_id = my_team_id())
    and athlete_id in (select id from athletes where team_id = my_team_id())
  );

-- evento para un grupo (athlete_id null + group_id) · borrar el grupo borra sus eventos
alter table events add column if not exists group_id uuid references athlete_groups(id) on delete cascade;
create index if not exists events_group_idx on events(group_id);

-- ─── 3. Invitación personal del deportista ─────────────────────────────────

-- tabla aparte: los deportistas leen las fichas de su equipo, pero los links
-- de invitación solo los ve el staff
create table if not exists athlete_invites (
  athlete_id uuid primary key references athletes(id) on delete cascade,
  token      uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table athlete_invites enable row level security;
drop policy if exists ai_staff_read on athlete_invites;
create policy ai_staff_read on athlete_invites for select
  using (is_staff() and athlete_id in (select id from athletes where team_id = my_team_id()));

-- si la ficha queda sin cuenta (el admin sacó a la persona del equipo, o se
-- borró su usuario), su link personal deja de servir: si no, quien ya lo tenía
-- podría volver a entrar con él y recuperar la ficha con todo su historial.
-- El coach genera uno nuevo cuando quiera volver a invitar.
create or replace function drop_invite_on_unlink() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if old.profile_id is not null and new.profile_id is null then
    delete from athlete_invites where athlete_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists trg_drop_invite_on_unlink on athletes;
create trigger trg_drop_invite_on_unlink
  after update of profile_id on athletes
  for each row execute function drop_invite_on_unlink();

-- link del deportista (lo crea si no existe) · solo staff del equipo
create or replace function athlete_invite_token(p_athlete_id uuid, p_renew boolean default false)
  returns uuid
  language plpgsql security definer set search_path = public as $$
declare
  v_token uuid;
begin
  if not is_staff() or not exists (select 1 from athletes where id = p_athlete_id and team_id = my_team_id()) then
    raise exception 'Solo el staff del equipo.';
  end if;
  if p_renew then
    delete from athlete_invites where athlete_id = p_athlete_id; -- el link viejo deja de servir
  end if;
  insert into athlete_invites (athlete_id) values (p_athlete_id) on conflict (athlete_id) do nothing;
  select token into v_token from athlete_invites where athlete_id = p_athlete_id;
  return v_token;
end $$;

-- datos para la página pública del link (sin sesión)
create or replace function athlete_invite_info(p_token uuid)
  returns table(athlete_name text, team_name text, team_logo text, claimed boolean, mine boolean)
  language sql stable security definer set search_path = public as $$
  select a.full_name, t.name, t.logo_url, a.profile_id is not null,
         a.profile_id is not null and a.profile_id = auth.uid()
  from athlete_invites i
  join athletes a on a.id = i.athlete_id
  join teams t on t.id = a.team_id
  where i.token = p_token;
$$;

-- vincula la cuenta logueada a la ficha del link y la deja en ese equipo
create or replace function claim_athlete_invite(p_token uuid) returns uuid
  language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ath athletes%rowtype;
  v_role text;
begin
  if v_uid is null then
    raise exception 'No autenticado.';
  end if;
  select a.* into v_ath from athlete_invites i join athletes a on a.id = i.athlete_id where i.token = p_token;
  if v_ath.id is null then
    raise exception 'El link no es válido o ya no existe. Pídele uno nuevo a tu coach.';
  end if;
  if v_ath.profile_id = v_uid then
    return v_ath.id; -- ya es suya
  end if;
  if v_ath.profile_id is not null then
    raise exception 'Este link ya fue usado por otra cuenta. Pídele uno nuevo a tu coach.';
  end if;
  if exists (select 1 from athletes where team_id = v_ath.team_id and profile_id = v_uid) then
    raise exception 'Tu cuenta ya está vinculada a otro deportista de este equipo.';
  end if;
  select role into v_role from team_members where team_id = v_ath.team_id and profile_id = v_uid;
  if v_role is not null and v_role <> 'athlete' then
    raise exception 'Tu cuenta es staff de este equipo; entra con otra cuenta para ser deportista.';
  end if;

  update athletes set profile_id = v_uid where id = v_ath.id;

  perform set_config('kurku.allow_profile_change', 'on', true);
  update profiles
    set team_id = v_ath.team_id,
        role = 'athlete',
        full_name = coalesce(nullif(full_name, ''), v_ath.full_name)
    where id = v_uid;
  perform set_config('kurku.allow_profile_change', '', true);

  return v_ath.id;
end $$;
