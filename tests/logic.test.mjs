import test from "node:test";
import assert from "node:assert/strict";
import { todayYmd, daysAgo, wallIso } from "../src/lib/date.ts";
import { weekStart } from "../src/lib/week.ts";
import { loadStats } from "../src/lib/load.ts";
import { assess, mergeDays, zonesByWeek } from "../src/lib/response.ts";
import { accessSummary, all, can, cleanAccess, eventArea } from "../src/lib/staff-access.ts";
import { safeNext } from "../src/lib/safe-next.ts";
import { bumpKg, changeVsPrevious, checkIndex, cleanDays, dayCheckIndexes, dayLabel, daySessions, hasPlan, dateInWeek, fmtSetsReps, normalizeExercise, parseExerciseList, parseWeek, repsNumber, weekStats, youtubeEmbed } from "../src/lib/plan.ts";

test("el día cambia a medianoche de Perú, no a las 7 p. m.", () => {
  const nightInLima = new Date("2026-12-21T01:30:00Z"); // domingo 20, 8:30 p. m.
  assert.equal(todayYmd(nightInLima), "2026-12-20");
  assert.equal(wallIso(nightInLima), "2026-12-20T20:30:00Z");
  assert.equal(daysAgo(1, nightInLima), "2026-12-19");
  assert.equal(weekStart(nightInLima), "2026-12-14");
});

test("sin 3 semanas de historial no hay agudo:crónico", () => {
  const today = new Date("2026-12-20T12:00:00");
  const log = (log_date) => ({ athlete_id: "a", log_date, duration_min: 60, rpe: 5 });
  assert.equal(loadStats([log("2026-12-19")], today).acwr, null);
  assert.equal(loadStats([log("2026-11-28"), log("2026-12-19")], today).acwr, 2);
});

test("el login no redirige fuera de Kurku", () => {
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "javascript:alert(1)", "/..//evil.com", "", null])
    assert.equal(safeNext(bad), null, String(bad));
  assert.equal(safeNext("/unirse/abc?codigo=1"), "/unirse/abc?codigo=1");
});

test("plan: lee rutinas viejas guardadas como texto", () => {
  const n = (sets_reps) => normalizeExercise({ name: "x", sets_reps });
  assert.deepEqual([n("4 × 8").sets, n("4 × 8").reps], [4, "8"]);
  assert.deepEqual([n("3x6 por lado").sets, n("3x6 por lado").reps, n("3x6 por lado").per_side], [3, "6", true]);
  assert.equal(n("al fallo").reps, "al fallo");
  assert.equal(fmtSetsReps(n("4x8 @70%")), "4 × 8 @70%");
});

test("plan: volumen e intensidad de la semana", () => {
  const ex = (o) => ({ name: "Sentadilla", sets_reps: "", ...o });
  const days = {
    1: { kind: "gym", title: "A", exercises: [
      ex({ sets: 4, reps: "8", kg: 100 }), // 32 reps, 3200 kg
      ex({ name: "Zancada", sets: 3, reps: "6", per_side: true, kg: 20 }), // 36 reps, 720 kg
      ex({ name: "Plancha", sets: 3, reps: "30 s", weighted: false }),
      ex({ name: "Remo", sets: 2, reps: "10" }), // sin peso
    ] },
    2: { kind: "other", title: "Surf" },
  };
  const s = weekStats(days);
  assert.deepEqual([s.gymDays, s.exercises, s.sets, s.reps, s.tonnage, s.incomplete], [1, 4, 12, 88, 3920, 1]);
  assert.equal(Math.round(s.avgKg), 58);
  // sin peso planificado se usa el último registrado
  assert.equal(weekStats(days, { remo: 50 }).tonnage, 4920);
  assert.equal(repsNumber("8-10"), 9);
  assert.equal(repsNumber("30 s"), null);
  assert.equal(repsNumber("30s"), null);
  assert.equal(repsNumber("máx"), null);
  assert.equal(changeVsPrevious(120, [null, 100, 100]), 20);
  assert.equal(changeVsPrevious(120, [null, 0]), null);
  assert.equal(bumpKg(days, 5, 2)[1].exercises[0].kg, 110.5);
});

test("plan: pegar una lista de ejercicios", () => {
  const [a, b, c, d] = parseExerciseList(
    "1. Sentadilla búlgara 4x8 80 kg descanso 90 s por lado (bajar lento)\nEjercicio\tSeries\tReps\tKg\tDescanso\tNota\nPress banca\t4\t6-8\t62,5\t2 min\tcodos cerrados\nRemo\t3x10\t40\t90\nDominadas 3 x máx https://youtu.be/dQw4w9WgXcQ",
  );
  assert.deepEqual([a.name, a.sets, a.reps, a.kg, a.rest_sec, a.per_side, a.note], ["Sentadilla búlgara", 4, "8", 80, 90, true, "bajar lento"]);
  assert.deepEqual([b.name, b.sets, b.reps, b.kg, b.rest_sec, b.note], ["Press banca", 4, "6-8", 62.5, 120, "codos cerrados"]);
  assert.deepEqual([c.name, c.sets, c.reps, c.kg, c.rest_sec], ["Remo", 3, "10", 40, 90]);
  assert.deepEqual([d.name, d.sets, d.reps, d.video_url], ["Dominadas", 3, "máx", "https://youtu.be/dQw4w9WgXcQ"]);
  assert.equal(parseExerciseList("Plancha 3x30s")[0].weighted, false);
  assert.equal(b.weighted, undefined);
});

test("plan: limpieza y semanas", () => {
  const days = { 1: { kind: "gym", title: "", exercises: [
    { name: "", sets_reps: "" },
    { name: "Press", sets_reps: "", sets: 4, reps: "8", video_url: "javascript:alert(1)", files: [{ path: "t1/a.mp4", name: "a", type: "video/mp4" }, { path: "t2/b.mp4", name: "b", type: "video/mp4" }], x: 1 },
  ] } };
  const [e, ...rest] = cleanDays(days, "t1")[1].exercises;
  assert.equal(rest.length, 0);
  assert.deepEqual([e.sets_reps, e.video_url, e.files.length, "x" in e], ["4 × 8", undefined, 1, false]);
  assert.equal(parseWeek("2026-12-30"), "2026-12-28");
  assert.equal(parseWeek("2026-02-31"), null);
  assert.equal(dateInWeek("2026-12-28", 0), "2027-01-03");
  assert.equal(youtubeEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(youtubeEmbed("https://evil.com/?u=youtube.com/watch?v=dQw4w9WgXcQ"), null);
});

test("respuesta a la carga: junta fuentes y compara con sus propias semanas", () => {
  const today = "2026-12-28";
  const day = (n) => new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10);
  const checkins = (f) => Array.from({ length: 28 }, (_, n) => ({ checkin_date: day(n), sleep_quality: 5, ...f(n) }));
  const merged = mergeDays(
    [{ checkin_date: day(0), sleep_hours: 8, sleep_quality: 5, mood: 5, soreness_overall: 2 }],
    [
      { day: day(0), source: "manual", sleep_hours: null, hrv: 40, resting_hr: 50, recovery: null },
      { day: day(0), source: "whoop", sleep_hours: "6.5", hrv: "71.2", resting_hr: null, recovery: 80 },
    ],
  );
  assert.deepEqual([merged[0].sleep, merged[0].hrv, merged[0].rhr, merged[0].recovery], [8, 71.2, 50, 80]);

  const run = (f, logs = []) => assess({ logs, days: mergeDays(checkins(f), []), today });
  assert.equal(assess({ logs: [], days: [], today }).verdict.key, "sin_datos");
  assert.equal(run(() => ({ sleep_hours: 8, mood: 5, soreness_overall: 2 })).verdict.key, "bien");
  assert.equal(run((n) => ({ sleep_hours: n < 7 ? 6.8 : 8, mood: 5, soreness_overall: 2 })).verdict.key, "vigilar");
  assert.equal(run((n) => ({ sleep_hours: n < 7 ? 5 : 8, mood: 5, soreness_overall: n < 7 ? 6 : 2 })).verdict.key, "bajar");
  const light = Array.from({ length: 26 }, (_, n) => ({ athlete_id: "a", log_date: day(n), duration_min: n < 7 ? 20 : 60, rpe: 5, feeling: 4 }));
  assert.equal(run(() => ({ sleep_hours: 8, mood: 5, soreness_overall: 2 }), light).verdict.key, "margen");
});

test("zonas de frecuencia cardíaca por semana", () => {
  const z = zonesByWeek([
    { week: "2026-12-21", zones: [60, 120] },
    { week: "2026-12-21", zones: [0, 60, 30] },
    { week: "2026-12-14", zones: [0, 0] },
    { week: "2026-12-07", zones: null },
  ]);
  assert.deepEqual([...z], [["2026-12-21", [60, 180, 30]]]);
});

test("permisos del staff: null es completo, lo desconocido no da acceso", () => {
  assert.equal(cleanAccess(null), null);
  assert.equal(cleanAccess(all("edit")), null);
  const a = cleanAccess({ salud: "edit", plan: "admin", calendario: "view" });
  assert.deepEqual(a, { calendario: "view", plan: "none", salud: "edit", formularios: "none", deportistas: "view", equipo: "view" });
  const fisio = { role: "coach", access: a };
  assert.ok(can(fisio, eventArea("injury"), "edit"));
  assert.ok(!can(fisio, eventArea("training"), "edit") && can(fisio, "calendario"));
  assert.ok(!can(fisio, "plan"));
  assert.ok(can({ role: "admin", access: a }, "plan", "edit"));
  assert.ok(can({ role: "coach", access: null }, "plan", "edit"));
  assert.ok(!can({ role: "athlete" }, "plan"));
  assert.match(accessSummary(a), /No ve plan físico, formularios/);
});

test("plan: varias sesiones en un día", () => {
  const gym = (kg) => ({ kind: "gym", title: "", exercises: [{ name: "Sentadilla", sets_reps: "", sets: 4, reps: "5", kg }] });
  const raw = { 1: { ...gym(100), more: [{ kind: "other", activity: "Bici", title: "", notes: " 40 min " }, { kind: "rest", title: "Descanso" }, gym(50)] } };
  const days = cleanDays(raw, "team");
  assert.equal(dayLabel(days[1]), "Gym + Bici + Gym"); // el descanso no cuenta junto a otra sesión
  assert.equal(daySessions(days[1])[1].notes, "40 min");
  assert.deepEqual(dayCheckIndexes(days[1]), [0, checkIndex(2, 0)]);
  assert.equal(weekStats(days).tonnage, 4 * 5 * 150);
  assert.equal(weekStats(days).gymDays, 1);
  assert.equal(daySessions(bumpKg(days, 10, 1)[1])[2].exercises[0].kg, 55);
  assert.deepEqual(cleanDays(days, "team"), days);
  // si se quita la primera, la segunda pasa a ser el día
  assert.equal(cleanDays({ 1: { kind: "rest", title: "Descanso", more: [raw[1].more[0]] } }, "team")[1].activity, "Bici");
  assert.ok(hasPlan({ 2: { kind: "other", activity: "Remo", title: "" } }) && !hasPlan({ 2: { kind: "rest", title: "Descanso" } }));
});
