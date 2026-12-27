"use client";

import { usePathname } from "next/navigation";

/** Con un deportista abierto en Equipos el menú se achica a solo íconos
 *  (menos en pantallas muy anchas), para dejarle espacio a las columnas. */
export const isCompactPath = (pathname: string) => /^\/equipos\/[^/]+\/[^/]+/.test(pathname);

export default function SidebarFrame({ children }: { children: React.ReactNode }) {
  const compact = isCompactPath(usePathname());
  return (
    <aside
      data-compact={compact}
      className={`group/side sticky top-0 hidden h-screen shrink-0 flex-col bg-nav text-nav-ink transition-[width] duration-200 lg:flex ${
        compact ? "w-[72px] 2xl:w-60" : "w-60"
      }`}
    >
      {children}
    </aside>
  );
}
