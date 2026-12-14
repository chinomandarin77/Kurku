"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import NavIcon from "./NavIcon";
import { rajdhani } from "./fonts";
import type { NavGroup, NavItem } from "./modules";
import { isCompactPath } from "./SidebarFrame";

export default function SideNav({ groups, badges = {} }: { groups: NavGroup[]; badges?: Record<string, number> }) {
  const pathname = usePathname();
  const compact = isCompactPath(pathname);
  // en modo compacto el texto queda para lectores de pantalla y tooltip
  const label = compact ? "sr-only 2xl:not-sr-only" : "";

  const item = (n: NavItem) => {
    const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
    return (
      <Link
        key={n.href}
        href={n.href}
        aria-current={active ? "page" : undefined}
        title={compact ? n.label : undefined}
        className={`relative flex items-center gap-3.5 py-2.5 ${compact ? "justify-center px-0 2xl:justify-start 2xl:px-5" : "px-5"} transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white ${
          active ? "bg-brand-strong text-white" : "text-nav-ink hover:bg-nav-2"
        }`}
      >
        <NavIcon name={n.key} className="h-5 w-5 shrink-0" />
        <span className={label}>{n.label}</span>
        {badges[n.key] > 0 && (
          <span
            aria-label={`${badges[n.key]} sin leer`}
            className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white ${
              compact ? "absolute ml-6 -mt-5 2xl:static 2xl:ml-auto 2xl:mt-0" : "ml-auto"
            }`}
          >
            {badges[n.key]}
          </span>
        )}
      </Link>
    );
  };

  return (
    <nav className={`${rajdhani.className} flex-1 overflow-y-auto pb-4 text-[15px] font-medium`}>
      {groups.map((g, i) => (
        <div key={g.title ?? i} className={i > 0 ? "mt-4" : ""}>
          {g.title && (
            <p
              className={`px-5 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-nav-ink-2 ${
                compact ? "hidden 2xl:block" : ""
              }`}
            >
              {g.title}
            </p>
          )}
          {g.title && compact && <hr className="mx-4 mb-2 border-nav-2 2xl:hidden" />}
          {g.items.map(item)}
        </div>
      ))}
    </nav>
  );
}
