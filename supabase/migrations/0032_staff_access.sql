-- 0032 · Permisos del staff elegidos por el administrador del equipo (head coach). Idempotente.
--
-- Cada miembro del staff tiene un título libre ("Fisio", "Coach de agua"…) y un nivel por área:
--   none = no ve · view = solo ve · edit = puede editar
-- `access` en null = acceso completo: el staff que ya existía sigue igual.
-- Las políticas nuevas son RESTRICTIVE: se suman a las que ya había y solo pueden quitar acceso.
-- El admin y los deportistas no cambian.

alter table team_members add column if not exists title  text;
alter table team_members add column if not exists access jsonb;
alter table team_invites add column if not exists title  text;
alter table team_invites add column if not exists access jsonb;

-- ─── Funciones base ─────────────────────────────────────────────────────────

/* Deja solo áreas y niveles válidos. Todo en "edit" = null (acceso completo).
   Nombres de deportistas y página del equipo los ve todo el equipo: mínimo "view". */
create or replace function clean_staff_access(p jsonb) returns jsonb
  language sql immutable set search_path = public as $$
  select case
    when p is null or jsonb_typeof(p) <> 'object' then null
    when bool_and(lvl = 'edit') then null
    else jsonb_object_agg(area, lvl) end
  from (
    select a.area,
      case when p ->> a.area in ('view', 'edit') then p ->> a.area
           when a.area in ('deportistas', 'equipo') then 'view'
           else 'none' end as lvl
    from unnest(array['calendario','plan','salud','formularios','deportistas','equipo']) as a(area)
  ) x;
$$;

/* ¿El usuario tiene al menos ese nivel en el área, en su equipo activo?
   A los deportistas los gobiernan las otras políticas: aquí siempre true. */
create or replace function staff_can(p_area text, p_level text default 'view') returns boolean
  language sql stable security definer set search_path = public as $$
  select coalesce((
    select p.role in ('admin', 'athlete')
        or m.access is null
        or m.access ->> p_area = 'edit'
        or (p_level = 'view' and m.access ->> p_area = 'view')
    from profiles p
    left join team_members m on m.team_id = p.team_id and m.profile_id = p.id
    where p.id = auth.uid()
  ), false);
$$;

/* ¿Es staff con permisos limitados en su equipo activo? */
create or replace function staff_restricted() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p
    join team_members m on m.team_id = p.team_id and m.profile_id = p.id
    where p.id = auth.uid() and p.role not in ('admin', 'athlete') and m.access is not null
  );
$$;

revoke execute on function staff_can(text, text), staff_restricted() from public, anon;
grant  execute on function staff_can(text, text), staff_restricted() to authenticated;

-- ─── Políticas por tabla ────────────────────────────────────────────────────

do $$
declare
  t record;
  own text;
begin
  for t in
    select * from (values
      -- tabla,                area,          tiene athlete_id (lo propio siempre se puede)
      ('session_logs',        'calendario',  true),
      ('training_sessions',   'calendario',  true),
      ('event_comments',      'calendario',  true),
      ('event_templates',     'calendario',  false),
      ('routines',            'plan',        true),
      ('routine_weeks',       'plan',        true),
      ('routine_checks',      'plan',        true),
      ('exercise_logs',       'plan',        true),
      ('health_checkins',     'salud',       true),
      ('recovery_daily',      'salud',       true),
      ('injuries',            'salud',       true),
      ('forms',               'formularios', false),
      ('form_assignments',    'formularios', true),
      ('form_responses',      'formularios', true)
    ) v(tbl, area, has_athlete)
  loop
    own := case when t.has_athlete then ' or athlete_id in (select my_athlete_ids())' else '' end;
    execute format('drop policy if exists sa_select on %I', t.tbl);
    execute format('drop policy if exists sa_insert on %I', t.tbl);
    execute format('drop policy if exists sa_update on %I', t.tbl);
    execute format('drop policy if exists sa_delete on %I', t.tbl);
    execute format('create policy sa_select on %I as restrictive for select to authenticated using ((select staff_can(%L, ''view''))%s)', t.tbl, t.area, own);
    execute format('create policy sa_insert on %I as restrictive for insert to authenticated with check ((select staff_can(%L, ''edit''))%s)', t.tbl, t.area, own);
    execute format('create policy sa_update on %I as restrictive for update to authenticated using ((select staff_can(%L, ''edit''))%s)', t.tbl, t.area, own);
    execute format('create policy sa_delete on %I as restrictive for delete to authenticated using ((select staff_can(%L, ''edit''))%s)', t.tbl, t.area, own);
  end loop;

  -- lo ve todo el equipo; escribir depende del área
  for t in
    select * from (values
      ('athlete_groups',        'deportistas'),
      ('athlete_group_members', 'deportistas'),
      ('announcements',         'equipo')
    ) v(tbl, area)
  loop
    execute format('drop policy if exists sa_insert on %I', t.tbl);
    execute format('drop policy if exists sa_update on %I', t.tbl);
    execute format('drop policy if exists sa_delete on %I', t.tbl);
    execute format('create policy sa_insert on %I as restrictive for insert to authenticated with check ((select staff_can(%L, ''edit'')))', t.tbl, t.area);
    execute format('create policy sa_update on %I as restrictive for update to authenticated using ((select staff_can(%L, ''edit'')))', t.tbl, t.area);
    execute format('create policy sa_delete on %I as restrictive for delete to authenticated using ((select staff_can(%L, ''edit'')))', t.tbl, t.area);
  end loop;
end $$;

-- eventos: las lesiones son del área de salud; el resto, del calendario
drop policy if exists sa_select on events;
drop policy if exists sa_insert on events;
drop policy if exists sa_update on events;
drop policy if exists sa_delete on events;
create policy sa_select on events as restrictive for select to authenticated
  using (case when kind = 'injury' then (select staff_can('salud', 'view')) else (select staff_can('calendario', 'view')) end
         or athlete_id in (select my_athlete_ids()));
create policy sa_insert on events as restrictive for insert to authenticated
  with check (case when kind = 'injury' then (select staff_can('salud', 'edit')) else (select staff_can('calendario', 'edit')) end);
create policy sa_update on events as restrictive for update to authenticated
  using (case when kind = 'injury' then (select staff_can('salud', 'edit')) else (select staff_can('calendario', 'edit')) end)
  with check (case when kind = 'injury' then (select staff_can('salud', 'edit')) else (select staff_can('calendario', 'edit')) end);
create policy sa_delete on events as restrictive for delete to authenticated
  using (case when kind = 'injury' then (select staff_can('salud', 'edit')) else (select staff_can('calendario', 'edit')) end);

-- fichas: cada uno puede seguir editando la suya
drop policy if exists sa_insert on athletes;
drop policy if exists sa_update on athletes;
drop policy if exists sa_delete on athletes;
create policy sa_insert on athletes as restrictive for insert to authenticated with check ((select staff_can('deportistas', 'edit')));
create policy sa_update on athletes as restrictive for update to authenticated using ((select staff_can('deportistas', 'edit')) or profile_id = auth.uid());
create policy sa_delete on athletes as restrictive for delete to authenticated using ((select staff_can('deportistas', 'edit')));

-- el link de acceso de un deportista solo lo ve quien puede editar fichas
drop policy if exists sa_select on athlete_invites;
create policy sa_select on athlete_invites as restrictive for select to authenticated using ((select staff_can('deportistas', 'edit')));

-- el resumen con IA mezcla carga y salud: hacen falta las dos
drop policy if exists sa_all on weekly_summaries;
create policy sa_all on weekly_summaries as restrictive for all to authenticated
  using ((select staff_can('calendario', 'view')) and (select staff_can('salud', 'view')));

drop policy if exists sa_update on teams;
create policy sa_update on teams as restrictive for update to authenticated using ((select staff_can('equipo', 'edit')));

-- la suscripción del equipo no es para staff con permisos limitados
drop policy if exists sa_select on team_subscriptions;
create policy sa_select on team_subscriptions as restrictive for select to authenticated
  using (not (select staff_restricted()) or is_platform_admin());

-- archivos
drop policy if exists "staff limitado: ver archivos" on storage.objects;
drop policy if exists "staff limitado: subir archivos" on storage.objects;
create policy "staff limitado: ver archivos" on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'exercise-files' or (select public.staff_can('plan', 'view')));
create policy "staff limitado: subir archivos" on storage.objects as restrictive for insert to authenticated
  with check (case bucket_id
    when 'exercise-files'     then (select public.staff_can('plan', 'edit'))
    when 'announcement-files' then (select public.staff_can('equipo', 'edit'))
    when 'athlete-photos'     then (select public.staff_can('deportistas', 'edit'))
    else true end);

-- Un miembro limitado no puede vincular una cuenta a una ficha: si vinculara la
-- suya, pasaría a ver los datos de ese deportista como si fueran propios.
create or replace function guard_athlete_link() returns trigger
  language plpgsql set search_path = public as $$
begin
  if new.profile_id is not null
     and (tg_op = 'INSERT' or new.profile_id is distinct from old.profile_id)
     and new.team_id = my_team_id() and staff_restricted() then
    raise exception 'Solo el administrador puede vincular cuentas a deportistas.';
  end if;
  return new;
end $$;
drop trigger if exists guard_athlete_link on athletes;
create trigger guard_athlete_link before insert or update of profile_id on athletes
  for each row execute function guard_athlete_link();

-- ─── Funciones que se saltan la RLS: comprueban el permiso ──────────────────

create or replace function athlete_invite_token(p_athlete_id uuid, p_renew boolean default false) returns uuid
  language plpgsql security definer set search_path = public as $$
declare v_token uuid;
begin
  if not is_staff() or not staff_can('deportistas', 'edit')
     or not exists (select 1 from athletes where id = p_athlete_id and team_id = my_team_id()) then
    raise exception 'No tienes permiso para dar acceso a deportistas.';
  end if;
  if p_renew then
    delete from athlete_invites where athlete_id = p_athlete_id; -- el link viejo deja de servir
  end if;
  insert into athlete_invites (athlete_id) values (p_athlete_id) on conflict (athlete_id) do nothing;
  select token into v_token from athlete_invites where athlete_id = p_athlete_id;
  return v_token;
end $$;

create or replace function set_athlete_invite_email(p_athlete_id uuid, p_email text) returns uuid
  language plpgsql security definer set search_path = public as $$
declare v_token uuid;
begin
  if not is_staff() or not staff_can('deportistas', 'edit')
     or not exists (select 1 from athletes where id = p_athlete_id and team_id = my_team_id()) then
    raise exception 'No tienes permiso para dar acceso a deportistas.';
  end if;
  insert into athlete_invites (athlete_id) values (p_athlete_id) on conflict (athlete_id) do nothing;
  update athlete_invites set email = nullif(lower(trim(p_email)), ''), email_sent_at = null
   where athlete_id = p_athlete_id returning token into v_token;
  return v_token;
end $$;

create or replace function mark_athlete_invite_sent(p_athlete_id uuid) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() or not staff_can('deportistas', 'edit')
     or not exists (select 1 from athletes where id = p_athlete_id and team_id = my_team_id()) then
    raise exception 'No tienes permiso para dar acceso a deportistas.';
  end if;
  update athlete_invites set email_sent_at = now() where athlete_id = p_athlete_id;
end $$;

-- quien solo mira no marca como leído lo que le escriben al coach
create or replace function mark_event_thread_read(p_event_id uuid, p_athlete_id uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare v_mine boolean := p_athlete_id in (select my_athlete_ids());
begin
  if not v_mine and not (is_staff() and staff_can('calendario', 'edit')) then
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

-- calendario externo (iCal): no hay sesión, se mira el permiso del dueño del enlace
create or replace function calendar_feed_events(p_token uuid)
  returns table(id uuid, kind text, title text, starts_at timestamptz, ends_at timestamptz, all_day boolean, location text, description text, team_name text)
  language plpgsql stable security definer set search_path = public as $$
declare
  v_profile uuid;
  v_team uuid;
  v_role text;
  v_access jsonb;
begin
  select f.profile_id, f.team_id into v_profile, v_team from calendar_feeds f where f.token = p_token;
  if v_profile is null then
    return;
  end if;
  select m.role, m.access into v_role, v_access from team_members m where m.team_id = v_team and m.profile_id = v_profile;
  if v_role is null then
    return; -- ya no pertenece al equipo
  end if;
  if v_role in ('admin', 'athlete') then
    v_access := null;
  end if;
  return query
  select e.id, e.kind, e.title, e.starts_at, e.ends_at, e.all_day, e.location, e.description, t.name
  from events e
  join teams t on t.id = e.team_id
  where e.team_id = v_team
    and e.starts_at > now() - interval '60 days'
    and (v_access is null
         or v_access ->> (case when e.kind = 'injury' then 'salud' else 'calendario' end) in ('view', 'edit'))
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

-- ─── Invitar y administrar al staff (solo el administrador) ─────────────────

drop function if exists create_team_invite(text, text);
create or replace function create_team_invite(p_email text, p_role text, p_title text default null, p_access jsonb default null) returns uuid
  language plpgsql security definer set search_path = public as $$
declare
  v_token uuid;
  v_title text := nullif(left(trim(p_title), 40), '');
  v_access jsonb := case when p_role = 'admin' then null else clean_staff_access(p_access) end;
begin
  if not is_admin() or my_team_id() is null then
    raise exception 'Solo el administrador del equipo puede invitar.';
  end if;
  if p_role not in ('admin','coach','fisico','nutricionista') then
    raise exception 'Rol inválido.';
  end if;
  insert into team_invites (team_id, email, role, title, access)
  values (my_team_id(), lower(trim(p_email)), p_role, v_title, v_access)
  on conflict (team_id, email) do update set role = excluded.role, title = excluded.title, access = excluded.access
  returning token into v_token;
  return v_token;
end $$;

create or replace function cancel_team_invite(p_id uuid) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Solo el administrador.'; end if;
  delete from team_invites where id = p_id and team_id = my_team_id();
end $$;

drop function if exists team_invite_info(uuid);
create function team_invite_info(p_token uuid) returns table(team_name text, role text, title text, access jsonb)
  language sql stable security definer set search_path = public as $$
  select t.name, i.role, i.title, i.access from team_invites i join teams t on t.id = i.team_id where i.token = p_token;
$$;

create or replace function claim_team_invite(p_token uuid) returns uuid
  language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_inv team_invites%rowtype;
  v_mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if v_uid is null then raise exception 'No autenticado.'; end if;
  select * into v_inv from team_invites where token = p_token;
  if v_inv.id is null then
    raise exception 'La invitación no existe o ya fue usada.';
  end if;
  if v_inv.email <> v_mail then
    raise exception 'Esta invitación es para otro correo (%).', v_inv.email;
  end if;
  insert into team_members (team_id, profile_id, role, title, access)
  values (v_inv.team_id, v_uid, v_inv.role, v_inv.title, v_inv.access)
    on conflict (team_id, profile_id) do update set role = excluded.role, title = excluded.title, access = excluded.access;
  perform set_config('kurku.allow_profile_change', 'on', true);
  update profiles set team_id = v_inv.team_id, role = v_inv.role where id = v_uid;
  perform set_config('kurku.allow_profile_change', '', true);
  delete from team_invites where id = v_inv.id;
  return v_inv.team_id;
end $$;

drop function if exists team_members_list();
create function team_members_list() returns table(id uuid, full_name text, avatar_url text, role text, title text, access jsonb)
  language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.avatar_url, m.role, m.title, case when is_admin() then m.access end
  from team_members m
  join profiles p on p.id = m.profile_id
  where m.team_id = my_team_id() and is_staff()
  order by m.role, p.full_name;
$$;

create or replace function set_member_access(p_profile_id uuid, p_title text, p_access jsonb) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Solo el administrador.'; end if;
  update team_members
     set title = nullif(left(trim(p_title), 40), ''), access = clean_staff_access(p_access)
   where team_id = my_team_id() and profile_id = p_profile_id and role not in ('admin', 'athlete');
  if not found then raise exception 'Esa persona no es del staff con permisos.'; end if;
end $$;

revoke execute on function create_team_invite(text, text, text, jsonb), cancel_team_invite(uuid), claim_team_invite(uuid),
  team_members_list(), set_member_access(uuid, text, jsonb) from public, anon;
grant execute on function create_team_invite(text, text, text, jsonb), cancel_team_invite(uuid), claim_team_invite(uuid),
  team_members_list(), set_member_access(uuid, text, jsonb) to authenticated;
grant execute on function team_invite_info(uuid) to anon, authenticated;
