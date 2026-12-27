/** Foto redonda o inicial. Sirve para equipos y deportistas. */
export default function Avatar({
  url,
  name,
  size = 36,
  square = false,
}: {
  url: string | null;
  name: string;
  size?: number;
  square?: boolean;
}) {
  const shape = square ? "rounded-lg" : "rounded-full";
  const style = { width: size, height: size };
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" style={style} className={`${shape} shrink-0 border border-line object-cover`} />
    );
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: Math.round(size * 0.38) }}
      className={`${shape} flex shrink-0 items-center justify-center bg-brand-soft font-bold text-brand-text`}
    >
      {initials || "?"}
    </span>
  );
}
