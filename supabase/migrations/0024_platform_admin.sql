-- kurku :: back-office interno (solo el equipo de Kurku)
--
-- Requiere 0022 y 0023. Se puede correr más de una vez.
--
-- - platform_admins: quiénes son "admin de Kurku" (no confundir con el admin
--   de un equipo). Se agregan a mano desde el SQL Editor:
--     insert into platform_admins (profile_id)
--     select id from auth.users where email = 'tu@correo.com';
-- - team_subscriptions: plan y estado de pago de cada equipo (cliente).
--   Por ahora se maneja a mano desde /admin; cuando haya pasarela de pago,
--   ella actualiza esta misma tabla.
-- - admin_audit_log: cada cambio que hace un admin de Kurku queda registrado.
--
-- Privacidad: las funciones de /admin devuelven datos de negocio (cuentas,
-- conteos, actividad), NUNCA respuestas de salud ni formularios.

create table if not exists platform_admins (
  profile_id uuid primary key references profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table platform_admins enable row level security;
-- sin políticas: solo se lee a través de las funciones security definer

create or replace function is_platform_admin() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where profile_id = auth.uid());
$$;

create table if not exists team_subscriptions (
  team_id            uuid primary key references teams(id) on delete cascade,
  plan               text not null default 'prueba'
                     check (plan in ('prueba','gratis','basico','pro','club')),
  status             text not null default 'trial'
                     check (status in ('trial','active','past_due','paused','canceled')),
  trial_ends_at      timestamptz default (now() + interval '30 days'),
  current_period_end timestamptz,
  athlete_limit      integer,
  price_monthly      numeric(10,2),
  currency           text not null default 'USD',
  provider           text,          -- pasarela de pago (cuando exista)
  provider_ref       text,          -- id del cliente/suscripción en la pasarela
  notes              text,
  updated_at         timestamptz not null default now()
);
alter table team_subscriptions enable row level security;
-- el staff del equipo ve su propio plan; los admins de Kurku, todos
drop policy if exists ts_sub_read on team_subscriptions;
create policy ts_sub_read on team_subscriptions for select
  using ((team_id = my_team_id() and is_staff()) or is_platform_admin());

-- todo equipo nuevo arranca en prueba
insert into team_subscriptions (team_id, trial_ends_at)
select id, created_at + interval '30 days' from teams
on conflict (team_id) do nothing;

create or replace function create_team_subscription() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  insert into team_subscriptions (team_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists trg_team_subscription on teams;
create trigger trg_team_subscription after insert on teams
  for each row execute function create_team_subscription();

create table if not exists admin_audit_log (
  id         bigint generated always as identity primary key,
  admin_id   uuid references profiles(id) on delete set null,
  team_id    uuid references teams(id) on delete set null,
  action     text not null,
  detail     jsonb,
  created_at timestamptz not null default now()
);
alter table admin_audit_log enable row level security;

-- ─── Funciones de /admin (todas exigen is_platform_admin) ──────────────────

create or replace function admin_overview()
  returns table(
    teams int, coaches int, athletes int, athletes_linked int,
    active_7d int, new_teams_30d int,
    paying int, trial int, mrr numeric
  )
  language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not is_platform_admin() then raise exception 'No autorizado.'; end if;
  return query
  select
    (select count(*)::int from teams),
    (select count(distinct profile_id)::int from team_members where role <> 'athlete'),
    (select count(*)::int from athletes where active),
    (select count(*)::int from athletes where active and profile_id is not null),
    (select count(*)::int from auth.users where last_sign_in_at > now() - interval '7 days'),
    (select count(*)::int from teams where created_at > now() - interval '30 days'),
    (select count(*)::int from team_subscriptions where status = 'active' and plan <> 'gratis'),
    (select count(*)::int from team_subscriptions where status = 'trial'),
    (select coalesce(sum(price_monthly), 0) from team_subscriptions where status = 'active');
end $$;

-- una fila por equipo (cliente), con su dueño, uso y plan
create or replace function admin_teams()
  returns table(
    id uuid, name text, sport text, created_at timestamptz,
    owner_name text, owner_email text, owner_last_sign_in timestamptz,
    staff int, athletes int, athletes_linked int,
    events_30d int, forms int, responses_30d int, checkins_30d int,
    last_activity timestamptz,
    plan text, status text, trial_ends_at timestamptz, current_period_end timestamptz,
    price_monthly numeric, currency text
  )
  language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not is_platform_admin() then raise exception 'No autorizado.'; end if;
  return query
  with owner as (
    -- dueño: quien creó el equipo; si no consta, el primer admin
    select distinct on (t.id) t.id as team_id, p.id as pid, p.full_name, u.email, u.last_sign_in_at
    from teams t
    left join team_members m on m.team_id = t.id and m.role = 'admin'
    left join profiles p on p.id = coalesce(t.created_by, m.profile_id)
    left join auth.users u on u.id = p.id
    order by t.id, (p.id = t.created_by) desc nulls last, m.created_at
  )
  select
    t.id, t.name, t.sport, t.created_at,
    o.full_name, o.email::text, o.last_sign_in_at,
    (select count(*)::int from team_members m where m.team_id = t.id and m.role <> 'athlete'),
    (select count(*)::int from athletes a where a.team_id = t.id and a.active),
    (select count(*)::int from athletes a where a.team_id = t.id and a.active and a.profile_id is not null),
    (select count(*)::int from events e where e.team_id = t.id and e.created_at > now() - interval '30 days'),
    (select count(*)::int from forms f where f.team_id = t.id and f.active),
    (select count(*)::int from form_responses r where r.team_id = t.id and r.created_at > now() - interval '30 days'),
    (select count(*)::int from health_checkins h where h.team_id = t.id and h.created_at > now() - interval '30 days'),
    (select max(u2.last_sign_in_at) from team_members m2 join auth.users u2 on u2.id = m2.profile_id where m2.team_id = t.id),
    s.plan, s.status, s.trial_ends_at, s.current_period_end, s.price_monthly, s.currency
  from teams t
  left join owner o on o.team_id = t.id
  left join team_subscriptions s on s.team_id = t.id
  order by t.created_at desc;
end $$;

-- staff de un equipo (para soporte): nombre, correo, rol y último ingreso
create or replace function admin_team_staff(p_team_id uuid)
  returns table(profile_id uuid, full_name text, email text, role text, last_sign_in timestamptz)
  language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not is_platform_admin() then raise exception 'No autorizado.'; end if;
  return query
  select p.id, p.full_name, u.email::text, m.role, u.last_sign_in_at
  from team_members m
  join profiles p on p.id = m.profile_id
  left join auth.users u on u.id = p.id
  where m.team_id = p_team_id and m.role <> 'athlete'
  order by m.role, p.full_name;
end $$;

create or replace function admin_set_subscription(
  p_team_id uuid, p_plan text, p_status text,
  p_trial_ends_at timestamptz, p_current_period_end timestamptz,
  p_athlete_limit integer, p_price_monthly numeric, p_currency text, p_notes text
) returns void
  language plpgsql security definer set search_path = public as $$
declare
  v_before jsonb;
begin
  if not is_platform_admin() then raise exception 'No autorizado.'; end if;
  select to_jsonb(s) into v_before from team_subscriptions s where team_id = p_team_id;
  insert into team_subscriptions as s (team_id, plan, status, trial_ends_at, current_period_end,
                                       athlete_limit, price_monthly, currency, notes, updated_at)
  values (p_team_id, p_plan, p_status, p_trial_ends_at, p_current_period_end,
          p_athlete_limit, p_price_monthly, coalesce(nullif(p_currency, ''), 'USD'), p_notes, now())
  on conflict (team_id) do update set
    plan = excluded.plan, status = excluded.status, trial_ends_at = excluded.trial_ends_at,
    current_period_end = excluded.current_period_end, athlete_limit = excluded.athlete_limit,
    price_monthly = excluded.price_monthly, currency = excluded.currency,
    notes = excluded.notes, updated_at = now();
  insert into admin_audit_log (admin_id, team_id, action, detail)
  values (auth.uid(), p_team_id, 'set_subscription',
          jsonb_build_object('before', v_before, 'plan', p_plan, 'status', p_status));
end $$;

create or replace function admin_audit(p_team_id uuid default null)
  returns table(created_at timestamptz, admin_name text, team_name text, action text, detail jsonb)
  language plpgsql stable security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'No autorizado.'; end if;
  return query
  select l.created_at, p.full_name, t.name, l.action, l.detail
  from admin_audit_log l
  left join profiles p on p.id = l.admin_id
  left join teams t on t.id = l.team_id
  where p_team_id is null or l.team_id = p_team_id
  order by l.created_at desc
  limit 100;
end $$;

-- solo usuarios logueados pueden llamarlas (y adentro se exige ser admin de Kurku)
do $$
declare f text;
begin
  foreach f in array array[
    'admin_overview()', 'admin_teams()', 'admin_team_staff(uuid)',
    'admin_set_subscription(uuid, text, text, timestamptz, timestamptz, integer, numeric, text, text)',
    'admin_audit(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
