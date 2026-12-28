// Fecha de "hoy" en hora de Lima (Perú primero). toISOString() da la fecha UTC
// y desde las 7 pm en Lima ya cuenta como mañana: el registro caía en otro día.
const TZ = "America/Lima";

export function todayLima(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Fecha (YYYY-MM-DD) de hace `n` días en hora de Lima. */
export function daysAgoLima(n: number): string {
  return todayLima(new Date(Date.now() - n * 86_400_000));
}
