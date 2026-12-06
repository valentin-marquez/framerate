import { type Health, hasRole, type Role } from "@framerate/contracts";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useUser } from "~/features/auth/hooks/useAuth";
import { cn } from "~/shared/lib/utils";

const TABS = [
  { to: "/admin/estado", label: "Estado", min: "support" },
  { to: "/admin/support", label: "Soporte", min: "support" },
  { to: "/admin/moderation", label: "Moderación", min: "moderator" },
  { to: "/admin/gatekeeper", label: "Gatekeeper", min: "moderator" },
  { to: "/admin/users", label: "Usuarios", min: "admin" },
] as const satisfies readonly { to: string; label: string; min: Role }[];

export type AdminSection = (typeof TABS)[number]["to"];
/** Lo pendiente de cada sección, para las pestañas (sale de `adminCounts`). Sin dato, la pestaña va sin número. */
export type AdminCounts = Partial<Record<AdminSection, number>>;
export type AdminKpi = { label: string; value: number | string; caption?: string; tone?: "error" | "warning" };

/** Lo pendiente de cada sección, desde el estado de los sistemas. */
export function countsFrom(health: Health): AdminCounts {
  const value = (id: Health["systems"][number]["id"]) => health.systems.find((s) => s.id === id)?.value;
  return {
    "/admin/estado": health.incidents.length,
    "/admin/support": value("support"),
    "/admin/moderation": value("moderation"),
    "/admin/gatekeeper": value("matching"),
  };
}

const DOT = { error: "bg-destructive", warning: "bg-warn" } as const;

/**
 * Envoltura de las páginas de /admin, al ancho del navbar: pestañas con lo pendiente de cada sección, título con una
 * frase de resumen y las acciones, y una franja de cifras en una sola tarjeta dividida antes del contenido.
 */
export function AdminPage({
  current,
  counts,
  title,
  summary,
  actions,
  kpis,
  children,
}: {
  current: AdminSection;
  counts?: AdminCounts | null;
  title: string;
  summary?: ReactNode;
  actions?: ReactNode;
  kpis?: AdminKpi[];
  children: ReactNode;
}) {
  const role = useUser()?.role ?? "user";
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 md:px-6">
      <nav aria-label="Administración" className="-mx-4 overflow-x-auto px-4 md:-mx-6 md:px-6">
        <ul className="flex w-max gap-6 border-border border-b">
          {TABS.filter((t) => hasRole(role, t.min)).map(({ to, label }) => {
            const on = current === to;
            const count = counts?.[to];
            return (
              <li key={to}>
                <Link
                  to={to}
                  prefetch="intent"
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "-mb-px flex items-center gap-2 border-b-2 py-3 text-label-md transition-colors",
                    on
                      ? "border-foreground text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                  {!!count && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-px text-label-xs tabular-nums",
                        on ? "bg-foreground text-background" : "bg-foreground/[0.07]",
                      )}
                    >
                      {count.toLocaleString("es-CL")}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="text-title-h4">{title}</h1>
          {summary && <div className="text-muted-foreground text-paragraph-sm">{summary}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {kpis && kpis.length > 0 && (
        <dl
          className={cn(
            "grid grid-cols-2 max-[22rem]:grid-cols-1 divide-foreground/10 overflow-hidden rounded-2xl border border-foreground/10 bg-card max-md:[&>*:nth-child(n+3)]:border-t max-[22rem]:[&>*:nth-child(n+2)]:border-t md:divide-x",
            kpis.length === 3 ? "md:grid-cols-3" : "md:grid-cols-4",
          )}
        >
          {kpis.map((k) => (
            <div
              key={k.label}
              className="min-w-0 space-y-1.5 border-foreground/10 px-4 py-4 max-md:even:border-l max-[22rem]:even:border-l-0 md:px-5"
            >
              <dt className="flex items-baseline gap-2 text-label-xs text-muted-foreground">
                {k.tone && (
                  <span className={cn("size-1.5 shrink-0 -translate-y-px rounded-full", DOT[k.tone])} aria-hidden />
                )}
                {k.label}
              </dt>
              <dd className="text-title-h5 tabular-nums sm:text-title-h4">
                {typeof k.value === "number" ? k.value.toLocaleString("es-CL") : k.value}
              </dd>
              {k.caption && <dd className="text-muted-foreground text-paragraph-xs">{k.caption}</dd>}
            </div>
          ))}
        </dl>
      )}
      {children}
    </div>
  );
}

/** Píldora de filtro de las páginas de admin (vista, sistema, veredicto); el filtro vive en la URL. */
export function AdminChip({ to, active, children }: { to: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      preventScrollReset
      replace
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-label-sm transition-[color,background-color,scale] active:scale-[0.97]",
        active ? "bg-foreground text-background" : "bg-secondary/60 text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}
