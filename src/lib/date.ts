// "Hoy" en la zona horaria del equipo. El servidor (Vercel) corre en UTC: sin
// esto, en Perú el día cambiaba a las 7 p. m.
// ponytail: una sola zona para todos; guardar una por equipo cuando haya clubes fuera de Perú.
export const APP_TZ = "America/Lima";

const fmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: APP_TZ,
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
});
const wall = (d: Date) => fmt.format(d).replace(" ", "T"); // YYYY-MM-DDTHH:mm:ss

export const todayYmd = (d = new Date()) => wall(d).slice(0, 10);
export const daysAgo = (n: number, d = new Date()) => todayYmd(new Date(d.getTime() - n * 864e5));
/** Date cuyos getDay()/getDate()/getHours() dan la hora de pared del equipo. */
export const localNow = (d = new Date()) => new Date(wall(d));
/** Para comparar con events.starts_at, que guarda la hora tal como se escribió. */
export const wallIso = (d = new Date()) => `${wall(d)}Z`;
