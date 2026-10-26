-- kurku :: una persona en varios equipos (coach multi-equipo)
--
-- Idea: profiles.team_id pasa a ser el "equipo activo". Todo el RLS existente
-- sigue funcionando igual (filtra por my_team_id()). La tabla team_members
-- guarda a qué equipos pertenece cada persona y con qué rol en cada uno, y
-- switch_team() cambia el equipo activo.
--
-- También cierra un hueco de seguridad: antes cualquier usuario podía cambiarse
-- a sí mismo team_id/role con un update directo a profiles (prof_update no
-- restringe columnas y protect_profile dejaba pasar al staff y a quien todavía
-- no tenía equipo). Ahora team_id/role solo cambian por las funciones de este
-- archivo (o un admin sobre OTRO miembro de su equipo, como hasta ahora).
--
-- Se puede correr más de una vez.

-- ─── Tabla de membresías ───────────────────────────────────────────────────

create table if not exists team_members (
  team_id    uuid not null references teams(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  role       text not null default 'athlete'
             check (role in ('admin','coach','fisico','nutricionista','athlete')),
  created_at timestamptz not null default now(),
  primary key (team_id, profile_id)
);
create index if not exists team_members_profile_idx on team_members(profile_id);
alter table team_members enable row level security;

-- lectura: tus propias membresías, y el staff ve las de su equipo activo.
-- Sin políticas de escritura: solo el trigger y las funciones de abajo.
drop policy if exists tm_read on team_members;
create policy tm_read on team_members for select
  using (profile_id = auth.uid() or (team_id = my_team_id() and is_staff()));

-- todos los que ya están en un equipo quedan como miembros de ese equipo
insert into team_members (team_id, profile_id, role)
select team_id, id, role from profiles where team_id is not null
on conflict (team_id, profile_id) do update set role = excluded.role;

-- ─── profiles: proteger team_id/role ───────────────────────────────────────

create or replace function protect_profile() returns trigger
  language plpgsql set search_path = public as $$
begin
  if new.team_id is not distinct from old.team_id and new.role is not distinct from old.role then
    return new;
  end if;
  -- SQL editor / service role (sin usuario logueado)
  if auth.uid() is null then
    return new;
  end if;
  -- cambios hechos por las funciones de este archivo
  if coalesce(current_setting('kurku.allow_profile_change', true), '') = 'on' then
    return new;
  end if;
  -- un admin gestionando a OTRO miembro de su equipo activo
  -- (prof_admin_manage ya limita el destino a su equipo o a null)
  if is_admin() and new.id <> auth.uid() and old.team_id = my_team_id() then
    return new;
  end if;
  new.team_id := old.team_id;
  new.role    := old.role;
  return new;
end $$;

-- mantiene team_members al día con el equipo activo y su rol
create or replace function sync_team_membership() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  if new.team_id is not null then
    insert into team_members (team_id, profile_id, role)
    values (new.team_id, new.id, new.role)
    on conflict (team_id, profile_id) do update set role = excluded.role;
  end if;
  -- sacado del equipo (team_id -> null): deja de ser miembro de ese equipo
  if tg_op = 'UPDATE' and old.team_id is not null and new.team_id is null then
    delete from team_members where team_id = old.team_id and profile_id = new.id;
  end if;
  return null;
end $$;

drop trigger if exists trg_sync_team_membership on profiles;
create trigger trg_sync_team_membership
  after insert or update of team_id, role on profiles
  for each row execute function sync_team_membership();

-- ─── Funciones para la app ─────────────────────────────────────────────────

-- equipos a los que pertenezco (la columna "Equipos")
create or replace function my_teams()
  returns table(id uuid, name text, logo_url text, sport text, role text, is_active boolean)
  language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.logo_url, t.sport, m.role,
         t.id = (select team_id from profiles where profiles.id = auth.uid())
  from team_members m
  join teams t on t.id = m.team_id
  where m.profile_id = auth.uid()
  order by t.name;
$$;

-- cambia el equipo activo (y el rol, que es por equipo)
create or replace function switch_team(p_team_id uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'No autenticado.';
  end if;
  select role into v_role from team_members
  where team_id = p_team_id and profile_id = auth.uid();
  if v_role is null then
    raise exception 'No perteneces a ese equipo.';
  end if;
  perform set_config('kurku.allow_profile_change', 'on', true);
  update profiles set team_id = p_team_id, role = v_role where id = auth.uid();
  perform set_config('kurku.allow_profile_change', '', true);
end $$;

-- crear equipo: ahora también puede el staff que ya tiene uno (queda como
-- admin del nuevo y pasa a ser su equipo activo)
create or replace function create_team_for_me(p_name text, p_location text, p_description text, p_logo_url text)
  returns uuid
  language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_existing uuid;
  v_team_id uuid;
begin
  if v_uid is null then
    raise exception 'No autenticado.';
  end if;

  select team_id into v_existing from profiles where id = v_uid;
  if v_existing is not null and not is_staff() then
    raise exception 'Ya perteneces a un equipo.';
  end if;

  insert into teams (name, sport, description, location, logo_url)
  values (p_name, 'sailing', p_description, p_location, p_logo_url)
  returning id into v_team_id;

  perform set_config('kurku.allow_profile_change', 'on', true);
  update profiles set team_id = v_team_id, role = 'admin' where id = v_uid;
  perform set_config('kurku.allow_profile_change', '', true);

  return v_team_id;
end $$;

-- unirse con el link de invitación: ahora también si ya estás en otro equipo
-- (entras como atleta; el admin te cambia el rol si eres staff)
create or replace function join_team_for_me(p_team_id uuid) returns uuid
  language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_full_name text;
  v_athlete_id uuid;
begin
  if v_uid is null then
    raise exception 'No autenticado.';
  end if;
  if not exists (select 1 from teams where id = p_team_id) then
    raise exception 'Equipo no encontrado.';
  end if;
  if exists (select 1 from team_members where team_id = p_team_id and profile_id = v_uid) then
    raise exception 'Ya perteneces a este equipo.';
  end if;

  select full_name into v_full_name from profiles where id = v_uid;

  perform set_config('kurku.allow_profile_change', 'on', true);
  update profiles set team_id = p_team_id, role = 'athlete' where id = v_uid;
  perform set_config('kurku.allow_profile_change', '', true);

  insert into athletes (team_id, profile_id, full_name)
  values (p_team_id, v_uid, coalesce(v_full_name, ''))
  returning id into v_athlete_id;

  return v_athlete_id;
end $$;

-- miembros del equipo activo, estén o no usándolo ahora (pantalla Miembros)
create or replace function team_members_list()
  returns table(id uuid, full_name text, avatar_url text, role text)
  language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.avatar_url, m.role
  from team_members m
  join profiles p on p.id = m.profile_id
  where m.team_id = my_team_id() and is_staff()
  order by m.role, p.full_name;
$$;

-- cambiar el rol de un miembro del equipo activo (solo admin)
create or replace function set_member_role(p_profile_id uuid, p_role text) returns void
  language plpgsql security definer set search_path = public as $$
declare
  v_team uuid := my_team_id();
  v_old text;
begin
  if not is_admin() then
    raise exception 'Solo el administrador.';
  end if;
  if p_role not in ('admin','coach','fisico','nutricionista','athlete') then
    raise exception 'Rol inválido.';
  end if;
  select role into v_old from team_members where team_id = v_team and profile_id = p_profile_id;
  if v_old is null then
    raise exception 'No es miembro del equipo.';
  end if;
  if p_profile_id = auth.uid() and p_role <> 'admin' then
    raise exception 'No puedes quitarte el rol de administrador a ti mismo.';
  end if;
  if v_old = 'admin' and p_role <> 'admin'
     and (select count(*) from team_members where team_id = v_team and role = 'admin') <= 1 then
    raise exception 'El equipo necesita al menos un administrador.';
  end if;

  update team_members set role = p_role where team_id = v_team and profile_id = p_profile_id;
  -- si este es su equipo activo, el rol activo también cambia
  perform set_config('kurku.allow_profile_change', 'on', true);
  update profiles set role = p_role where id = p_profile_id and team_id = v_team;
  perform set_config('kurku.allow_profile_change', '', true);
end $$;

-- sacar a alguien del equipo activo (solo admin). Su ficha de atleta queda
-- (con su historial) pero desvinculada de la cuenta. Si estaba usando este
-- equipo, pasa a otro de sus equipos o queda sin equipo.
create or replace function remove_member(p_profile_id uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare
  v_team uuid := my_team_id();
  v_next uuid;
  v_next_role text;
begin
  if not is_admin() then
    raise exception 'Solo el administrador.';
  end if;
  if p_profile_id = auth.uid() then
    raise exception 'No puedes sacarte a ti mismo.';
  end if;
  if not exists (select 1 from team_members where team_id = v_team and profile_id = p_profile_id) then
    raise exception 'No es miembro del equipo.';
  end if;

  update athletes set profile_id = null where team_id = v_team and profile_id = p_profile_id;
  delete from team_members where team_id = v_team and profile_id = p_profile_id;

  select team_id, role into v_next, v_next_role
  from team_members where profile_id = p_profile_id
  order by created_at limit 1;

  perform set_config('kurku.allow_profile_change', 'on', true);
  update profiles set team_id = v_next, role = coalesce(v_next_role, 'athlete')
  where id = p_profile_id and team_id = v_team;
  perform set_config('kurku.allow_profile_change', '', true);
end $$;
