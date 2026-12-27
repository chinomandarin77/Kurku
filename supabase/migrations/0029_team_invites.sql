-- 0029 · Invitar staff (coach, físico, nutricionista) por correo. Idempotente.
-- (Aplicada en la base el 26 dic 2026 con el nombre "0027_team_invites"; el número
--  del archivo es 0029 porque 0027 y 0028 ya los usaba otra migración.)
create table if not exists team_invites (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references teams(id) on delete cascade,
  email      text not null,
  role       text not null check (role in ('admin','coach','fisico','nutricionista')),
  token      uuid not null unique default gen_random_uuid(),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (team_id, email)
);
alter table team_invites enable row level security;
drop policy if exists ti_admin_read on team_invites;
create policy ti_admin_read on team_invites for select using (is_admin() and team_id = my_team_id());

create or replace function create_team_invite(p_email text, p_role text) returns uuid
  language plpgsql security definer set search_path = public as $$
declare v_token uuid;
begin
  if not is_admin() or my_team_id() is null then
    raise exception 'Solo el administrador del equipo puede invitar.';
  end if;
  if p_role not in ('admin','coach','fisico','nutricionista') then
    raise exception 'Rol inválido.';
  end if;
  insert into team_invites (team_id, email, role)
  values (my_team_id(), lower(trim(p_email)), p_role)
  on conflict (team_id, email) do update set role = excluded.role
  returning token into v_token;
  return v_token;
end $$;

create or replace function team_invite_info(p_token uuid)
  returns table(team_name text, role text)
  language sql stable security definer set search_path = public as $$
  select t.name, i.role from team_invites i join teams t on t.id = i.team_id where i.token = p_token;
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
  insert into team_members (team_id, profile_id, role) values (v_inv.team_id, v_uid, v_inv.role)
    on conflict (team_id, profile_id) do update set role = excluded.role;
  perform set_config('kurku.allow_profile_change', 'on', true);
  update profiles set team_id = v_inv.team_id, role = v_inv.role where id = v_uid;
  perform set_config('kurku.allow_profile_change', '', true);
  delete from team_invites where id = v_inv.id;
  return v_inv.team_id;
end $$;

revoke execute on function create_team_invite(text, text) from public, anon;
revoke execute on function claim_team_invite(uuid) from public, anon;
grant execute on function create_team_invite(text, text) to authenticated;
grant execute on function claim_team_invite(uuid) to authenticated;
grant execute on function team_invite_info(uuid) to anon, authenticated;
