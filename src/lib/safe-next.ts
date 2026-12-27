/** Solo rutas internas: `?next=https://otro.sitio` no puede sacar al usuario de Kurku. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next?.startsWith("/")) return null;
  const base = "https://kurku.invalid";
  const url = new URL(next, base); // normaliza //, barras invertidas y tabs
  if (url.origin !== base || url.pathname.startsWith("//")) return null;
  return url.pathname + url.search + url.hash;
}
