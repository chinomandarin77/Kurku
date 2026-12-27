-- 0028 · El link personal del deportista ya sabe su correo (si el coach lo escribió):
-- así la pantalla de acceso solo le pide crear la contraseña. Idempotente.
create or replace function invite_email(p_token uuid) returns text
  language sql stable security definer set search_path = public as $$
  select i.email from athlete_invites i
  join athletes a on a.id = i.athlete_id
  where i.token = p_token and a.profile_id is null;
$$;
revoke execute on function invite_email(uuid) from public;
grant execute on function invite_email(uuid) to anon, authenticated;
