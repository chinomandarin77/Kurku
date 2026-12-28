-- El atleta registra sus propios entrenos (duración + RPE) desde el celular.
-- Antes solo el staff podía insertar en training_sessions, lo que obligaba al
-- entrenador a teclear todo: la objeción nº 1 del panel de compradores.
create policy ts_athlete_insert on training_sessions for insert
  with check (
    team_id = my_team_id()
    and athlete_id in (select my_athlete_ids())
    and source = 'atleta'
  );

-- Puede corregir o borrar solo lo que él mismo registró.
create policy ts_athlete_delete on training_sessions for delete
  using (
    team_id = my_team_id()
    and athlete_id in (select my_athlete_ids())
    and source = 'atleta'
  );
