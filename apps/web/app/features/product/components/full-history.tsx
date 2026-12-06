import type { Offer } from "@framerate/contracts";
import { IconCheck, IconX } from "@tabler/icons-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { Button } from "~/shared/components/primitives/button";
import { DialogDescription, DialogTitle } from "~/shared/components/primitives/dialog";
import { StoreLogo } from "~/shared/components/store-logo";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import { bestOf, type HistoryDay, PERIODS, type Period, type PriceKind } from "../utils/price-history";

const LinesChart = lazy(() => import("./price-chart").then((m) => ({ default: m.LinesChart })));

// Colores de las líneas por tienda: diez distintos, ninguno repetido.
const STORE_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#06b6d4",
  "#84cc16",
];

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
  ...rest
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
} & Record<`data-${string}`, string | undefined>) {
  return (
    <fieldset
      aria-label={label}
      className={cn("inline-flex min-w-0 rounded-lg border border-foreground/10 p-0.5", className)}
      {...rest}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-label-xs transition-colors sm:flex-none",
            o.value === value ? "bg-foreground/[0.07] text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  );
}

export const periodOptions = PERIODS.map((p) => ({ value: p.key as string, label: p.label }));

const KIND_OPTIONS: { value: PriceKind; label: string }[] = [
  { value: "cash", label: "Transferencia" },
  { value: "card", label: "Con tarjeta" },
];

type StoreRow = {
  store: string;
  storeName: string;
  icon?: string | null;
  color: string;
  series: (number | null)[];
  today: number | null;
  min: number | null;
  max: number | null;
};

/** Cada tienda del período: su serie día a día, hoy, más bajo y más alto; ordenadas por el precio de hoy. */
function storeRows(days: HistoryDay[], offers: Offer[], kind: PriceKind): StoreRow[] {
  const icons = new Map(offers.map((o) => [o.store.slug, o.store.iconUrl]));
  const names = new Map<string, string>();
  for (const d of days) for (const s of d.stores) names.set(s.store, s.storeName);
  return [...names]
    .toSorted((a, b) => a[1].localeCompare(b[1]))
    .map(([store, storeName], i) => {
      const series = days.map((d) => {
        const s = d.stores.find((x) => x.store === store);
        return s?.inStock ? s[kind] : null;
      });
      const vals = series.filter((v): v is number => v !== null);
      return {
        store,
        storeName,
        icon: icons.get(store),
        // El color sigue a la tienda (orden alfabético), no a su puesto: cambiar de período no la repinta.
        color: STORE_COLORS[i % STORE_COLORS.length] ?? "#888",
        series,
        today: series.at(-1) ?? null,
        min: vals.length ? Math.min(...vals) : null,
        max: vals.length ? Math.max(...vals) : null,
      };
    })
    .toSorted((a, b) => (a.today ?? Number.POSITIVE_INFINITY) - (b.today ?? Number.POSITIVE_INFINITY));
}

/** Tendencia en miniatura, en SVG plano: decenas por pantalla y sin interacción. En su propia escala: muestra la forma. */
function Spark({ series, color, className }: { series: (number | null)[]; color: string; className?: string }) {
  const vals = series.filter((v): v is number => v !== null);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const w = 100;
  const h = 24;
  const n = Math.max(1, series.length - 1);
  const y = (v: number) => (hi === lo ? h / 2 : h - 2 - ((v - lo) / (hi - lo)) * (h - 4));
  let d = "";
  series.forEach((v, i) => {
    if (v === null) return;
    const prev = series[i - 1];
    d += prev == null ? `M${(i / n) * w},${y(v)}` : `V${y(v)}`;
    d += `H${((i + 1) / n) * w}`;
  });
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * Pantalla completa: la tabla es el control. Cada fila enciende la línea de su tienda (la casilla lleva el color de
 * la línea), con su tendencia en miniatura y cuánto más cuesta que la más barata hoy. Parte con las tres más baratas.
 */
export function FullHistory({
  productName,
  days,
  offers,
  period,
  onPeriod,
  onClose,
}: {
  productName: string;
  days: HistoryDay[];
  offers: Offer[];
  period: Period;
  onPeriod: (key: string) => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<PriceKind>("cash");
  const rows = useMemo(() => storeRows(days, offers, kind), [days, offers, kind]);
  const best = useMemo(() => days.map((d) => bestOf(d, kind)?.[kind] ?? null), [days, kind]);
  const [on, setOn] = useState(
    () =>
      new Set(
        rows
          .filter((r) => r.today !== null)
          .slice(0, 3)
          .map((r) => r.store),
      ),
  );
  const top = rows[0]?.today ?? null;
  const toggle = (store: string) =>
    setOn((prev) => {
      const next = new Set(prev);
      if (!next.delete(store)) next.add(store);
      return next;
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <DialogTitle>Historial de precios</DialogTitle>
          <DialogDescription className="mt-1 truncate">{productName}</DialogDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Período" options={periodOptions} value={period.key} onChange={onPeriod} />
          <Segmented label="Precio" options={KIND_OPTIONS} value={kind} onChange={setKind} />
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Cerrar">
            <IconX />
          </Button>
        </div>
      </div>

      <Suspense fallback={<div className="h-80" />}>
        <LinesChart
          days={days.map((d) => d.day)}
          best={best}
          lines={rows
            .filter((r) => on.has(r.store))
            .map((r) => ({ key: r.store, name: r.storeName, color: r.color, values: r.series }))}
          className="h-80"
        />
      </Suspense>

      <div className="flex items-center justify-between text-muted-foreground text-paragraph-xs">
        <span>
          {on.size === 0 ? "Elige tiendas en la tabla para compararlas" : `${on.size} de ${rows.length} en el gráfico`}
        </span>
        {on.size > 0 && (
          <button type="button" onClick={() => setOn(new Set())} className="cursor-pointer hover:text-foreground">
            Quitar todas
          </button>
        )}
      </div>

      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-[560px] whitespace-nowrap text-foreground text-paragraph-sm">
          <thead>
            <tr className="text-left text-muted-foreground text-paragraph-xs">
              <th className="py-2 pl-4 font-normal sm:pl-2">Tienda</th>
              <th className="py-2 font-normal">Tendencia</th>
              <th className="py-2 text-right font-normal">Hoy</th>
              <th className="py-2 text-right font-normal">Más bajo</th>
              <th className="py-2 text-right font-normal">Más alto</th>
              <th className="py-2 pr-4 text-right font-normal sm:pr-2">Diferencia</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-foreground/[0.06] border-foreground/[0.06] border-t">
            {rows.map((r, i) => {
              const active = on.has(r.store);
              return (
                <tr
                  key={r.store}
                  onClick={() => toggle(r.store)}
                  className={cn(
                    "cursor-pointer transition-colors hover:bg-foreground/[0.03]",
                    active && "bg-foreground/[0.02]",
                  )}
                >
                  <td className="py-2 pl-4 sm:pl-2">
                    <span className="flex items-center gap-2.5">
                      <button
                        type="button"
                        aria-pressed={active}
                        aria-label={`Mostrar ${r.storeName} en el gráfico`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggle(r.store);
                        }}
                        className="grid size-4 shrink-0 cursor-pointer place-items-center rounded-[5px] border border-foreground/25 transition-colors"
                        style={active ? { background: r.color, borderColor: r.color } : undefined}
                      >
                        <IconCheck
                          className={cn("size-3 text-white transition-opacity", active ? "opacity-100" : "opacity-0")}
                          stroke={3}
                        />
                      </button>
                      <StoreLogo
                        store={{ name: r.storeName, slug: r.store, icon_url: r.icon }}
                        className="size-6 rounded-md"
                      />
                      <span className={cn(r.today === null && "text-muted-foreground")}>{r.storeName}</span>
                    </span>
                  </td>
                  <td className="py-2">
                    <Spark
                      series={r.series}
                      color={active ? r.color : "currentColor"}
                      className={cn("h-6 w-24", !active && "opacity-40")}
                    />
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {r.today === null ? "Sin stock" : formatCLP(r.today)}
                  </td>
                  <td className="py-2 text-right text-muted-foreground tabular-nums">
                    {r.min === null ? "" : formatCLP(r.min)}
                  </td>
                  <td className="py-2 text-right text-muted-foreground tabular-nums">
                    {r.max === null ? "" : formatCLP(r.max)}
                  </td>
                  <td className="py-2 pr-4 text-right text-muted-foreground text-paragraph-xs tabular-nums sm:pr-2">
                    {r.today === null || top === null ? "" : i === 0 ? "Más barata" : `+${formatCLP(r.today - top)}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
