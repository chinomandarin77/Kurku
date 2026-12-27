import test from "node:test";
import assert from "node:assert/strict";
import { todayYmd, daysAgo, wallIso } from "../src/lib/date.ts";
import { weekStart } from "../src/lib/week.ts";
import { loadStats } from "../src/lib/load.ts";
import { safeNext } from "../src/lib/safe-next.ts";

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
