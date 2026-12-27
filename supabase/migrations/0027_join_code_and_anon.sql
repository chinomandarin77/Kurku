-- 0027 · El link de equipo pide un código secreto + se cierran funciones internas a anon
-- Idempotente.

create table if not exists team_join_codes (
  team_id uuid primary key references teams(id) on delete cascade,
  code    uuid not null default gen_random_uuid()
);
-- sin políticas: solo se lee a través de las funciones de abajo
alter table team_join_codes enable row level security;

create or replace function team_join_code(p_renew boolean default false) returns uuid
  language plpgsql security definer set search_path = public as $$
declare v_code uuid;
begin
  if not is_staff() or my_team_id() is null then
    raise exception 'Solo el staff del equipo.';
  end if;
  insert into team_join_codes (team_id) values (my_team_id()) on conflict (team_id) do nothing;
  if p_renew then
    update team_join_codes set code = gen_random_uuid() where team_id = my_team_id();
  end if;
  select code into v_code from team_join_codes where team_id = my_team_id();
  return v_code;
end $$;
revoke execute on function team_join_code(boolean) from public, anon;
grant execute on function team_join_code(boolean) to authenticated;

drop function if exists join_team_for_me(uuid);
create or replace function join_team_for_me(p_team_id uuid, p_code uuid) returns uuid
  language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_full_name text;
  v_athlete_id uuid;
begin
  if v_uid is null then
    raise exception 'No autenticado.';
  end if;
  if not exists (select 1 from team_join_codes where team_id = p_team_id and code = p_code) then
    raise exception 'El link no es válido o venció. Pídele uno nuevo a tu coach.';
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
revoke execute on function join_team_for_me(uuid, uuid) from public, anon;
grant execute on function join_team_for_me(uuid, uuid) to authenticated;

-- funciones de trigger: nadie debe poder llamarlas por la API
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('handle_new_user', 'rls_auto_enable', 'sync_team_membership',
                        'drop_invite_on_unlink', 'create_team_subscription')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
