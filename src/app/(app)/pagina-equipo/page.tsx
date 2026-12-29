import Link from "next/link";
import { requireUser, isAdmin, staffOnly } from "@/lib/auth";
import { can } from "@/lib/staff-access";
import PageHead from "../PageHead";
import TeamGallery from "./TeamGallery";
import ModuleToggles from "./ModuleToggles";
import AnnouncementForm from "./AnnouncementForm";
import { Card, Tabs, Empty } from "../ui";

type Ann = {
  id: string;
  body: string;
  created_at: string;
  attachment_urls: string[] | null;
  profiles: { full_name: string | null; avatar_url: string | null } | null;
};

const IMG_EXT = /\.(jpe?g|png|gif|webp|avif|bmp|svg)(\?|$)/i;

function fileName(url: string) {
  try {
    return decodeURIComponent(url.split("/").pop() || "archivo").replace(
      /^\d+-/,
      "",
    );
  } catch {
    return "archivo";
  }
}

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `hace ${hr} h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `hace ${day} d`;
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
  });
}

export default async function PaginaEquipoPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; tab?: string }>;
}) {
  const { supabase, profile } = await requireUser();
  staffOnly(profile);
  const { editar, tab } = await searchParams;
  const editing = isAdmin(profile) && editar === "1";
  const activeTab = tab === "archivos" ? "archivos" : "avisos";
  const [{ data: items }, { data: team }] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, body, created_at, attachment_urls, profiles(full_name, avatar_url)")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("teams")
      .select("gallery_urls, hidden_modules")
      .eq("id", profile!.team_id)
      .single<{ gallery_urls: string[]; hidden_modules: string[] }>(),
  ]);
  const galleryUrls = team?.gallery_urls ?? [];
  const showGallery = editing || galleryUrls.length > 0;

  const files = ((items as Ann[] | null) ?? []).flatMap((a) =>
    (a.attachment_urls ?? []).map((url) => ({
      url,
      author: a.profiles?.full_name ?? "—",
      created_at: a.created_at,
    })),
  );

  return (
    <div className="space-y-4">
      {editing && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-info/40 bg-info-soft px-4 py-3 text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-info-text">
            Modo personalización
          </span>
          <Link href="/pagina-equipo" className="text-sm text-ink-2 hover:text-ink">
            Salir
          </Link>
        </div>
      )}
      <div
        className={`grid gap-6 ${
          showGallery || editing ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" : ""
        }`}
      >
      <div className="max-w-2xl space-y-6">
        <PageHead
          eyebrow="Flota · ILCA"
          title="Página del equipo"
          subtitle="Avisos de regata, entrenamiento físico, nutrición o del club — lo último que publicó el staff."
        />

        <Tabs
          items={[
            { label: "Avisos", href: "/pagina-equipo", active: activeTab === "avisos" },
            {
              label: `Archivos (${files.length})`,
              href: "/pagina-equipo?tab=archivos",
              active: activeTab === "archivos",
            },
          ]}
        />

        {activeTab === "archivos" ? (
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {files.map((f) => (
                <li key={f.url} className="flex items-center gap-3 px-5 py-3 text-sm">
                  {IMG_EXT.test(f.url) ? (
                    <a href={f.url} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.url} alt="" className="h-10 w-10 shrink-0 rounded border border-line object-cover" />
                    </a>
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-line text-brand-text">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                        <path d="M21.44 11.05 12.25 20.24a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                      </svg>
                    </span>
                  )}
                  <a
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 flex-1 truncate text-brand-text hover:underline"
                  >
                    {fileName(f.url)}
                  </a>
                  <span className="shrink-0 text-xs text-ink-3">
                    {f.author} · {timeAgo(f.created_at)}
                  </span>
                </li>
              ))}
              {!files.length && (
                <li>
                  <Empty title="Sin archivos. Aparecen acá cuando el staff adjunta algo a un aviso." />
                </li>
              )}
            </ul>
          </Card>
        ) : (
          <>
        {can(profile, "equipo", "edit") && <AnnouncementForm />}

      <ul className="space-y-3">
        {(items as Ann[] | null)?.map((a) => (
          <li
            key={a.id}
            className="relative flex gap-3 rounded-xl border border-line bg-surface p-5 text-sm transition hover:border-line-strong"
          >
            {a.profiles?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={a.profiles.avatar_url}
                alt=""
                className="h-9 w-9 shrink-0 rounded-full border border-line object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-text">
                {(a.profiles?.full_name || "?").charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="truncate font-semibold text-ink">
                  {a.profiles?.full_name ?? "—"}
                </span>
                <span className="shrink-0 text-xs text-ink-3">{timeAgo(a.created_at)}</span>
              </div>
              {a.body && (
                <p className="mt-1 whitespace-pre-wrap text-ink-2">{a.body}</p>
              )}
              {!!a.attachment_urls?.length && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {a.attachment_urls.map((url) =>
                    IMG_EXT.test(url) ? (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt=""
                          className="h-28 w-28 rounded-lg border border-line object-cover transition hover:opacity-90"
                        />
                      </a>
                    ) : (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 rounded-lg border border-line bg-sunken px-2.5 py-1.5 text-xs text-brand-text transition hover:border-brand/60"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3 w-3">
                          <path d="M21.44 11.05 12.25 20.24a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                        </svg>
                        {fileName(url)}
                      </a>
                    ),
                  )}
                </div>
              )}
            </div>
          </li>
        ))}
        {!items?.length && (
          <li>
            <Empty
              title="Todavía no hay avisos."
              hint={can(profile, "equipo", "edit") ? "Publica el primero arriba." : "Cuando el staff publique algo, aparece acá."}
            />
          </li>
        )}
        </ul>
          </>
        )}
      </div>

      {(showGallery || editing) && (
        <div className="space-y-6">
          {editing && (
            <ModuleToggles initialHidden={team?.hidden_modules ?? []} />
          )}
          {showGallery && (
            <TeamGallery editing={editing} initialUrls={galleryUrls} />
          )}
        </div>
      )}
      </div>
    </div>
  );
}
