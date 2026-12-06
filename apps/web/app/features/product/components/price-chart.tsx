import { curveStepAfter } from "@visx/curve";
import { localPoint } from "@visx/event";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { AreaClosed, LinePath } from "@visx/shape";
import { type ReactNode, useId, useState } from "react";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";

// Este módulo se carga aparte (React.lazy en price-history-panel): los gráficos no pesan en la carga de la ficha.

const dayFmt = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
export const dayLabel = (day: string) => dayFmt.format(new Date(`${day}T12:00:00Z`)).replace(".", "");
const compactCLP = (v: number) => `$${Math.round(v / 1000).toLocaleString("es-CL")} mil`;
/** Ancho aproximado de un texto de 11 px en Satoshi: el fondo de la pastilla se dibuja sin medir el DOM. */
const textWidth = (s: string) => s.length * 11 * 0.56;

export type Series = { key: string; name: string; color: string; values: (number | null)[] };
type Pt = { i: number; v: number | null };

/**
 * Cada día es un tramo [i, i + 1): la serie va en escalones y el último día se alarga hasta el borde, así el precio de
 * hoy tiene ancho y se puede apuntar.
 */
const points = (values: (number | null)[]): Pt[] => [
  ...values.map((v, i) => ({ i, v })),
  { i: values.length, v: values.at(-1) ?? null },
];
const defined = (p: Pt) => p.v !== null;

function bounds(series: (number | null)[][], padLo: number, padHi: number): [number, number] {
  const vals = series.flat().filter((v): v is number => v !== null);
  if (vals.length === 0) return [0, 1];
  return [Math.min(...vals) - padLo, Math.max(...vals) + padHi];
}

type Scale = ReturnType<typeof scaleLinear<number>>;

/** Día bajo el puntero (o el dedo). `touch-action: pan-y` deja hacer scroll vertical sin perder el arrastre lateral. */
function useHover(count: number, x: Scale, left: number) {
  const [hover, setHover] = useState<number | null>(null);
  const handlers = {
    onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => {
      const p = localPoint(e);
      if (!p) return;
      setHover(Math.min(Math.max(Math.floor(x.invert(p.x - left)), 0), count - 1));
    },
    onPointerLeave: () => setHover(null),
  };
  return [hover, handlers] as const;
}

function DayTicks({ days, x, y, width }: { days: string[]; x: Scale; y: number; width: number }) {
  const count = Math.max(2, Math.min(days.length, Math.floor(width / 84)));
  const step = (days.length - 1) / (count - 1);
  return (
    <g fontSize={11} fill="currentColor" fillOpacity={0.55}>
      {Array.from({ length: count }, (_, k) => {
        const i = Math.round(k * step);
        const first = k === 0;
        const last = k === count - 1;
        return (
          <text
            key={days[i]}
            x={first ? x(0) : last ? x(days.length) : x(i + 0.5)}
            y={y}
            textAnchor={first ? "start" : last ? "end" : "middle"}
          >
            {dayLabel(days[i] ?? "")}
          </text>
        );
      })}
    </g>
  );
}

function TipBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-44 rounded-xl border border-foreground/10 bg-popover px-3 py-2 text-paragraph-xs shadow-[0_12px_32px_-8px_rgb(0_0_0/0.18),0_2px_6px_-2px_rgb(0_0_0/0.08)] dark:border-white/10">
      <p className="mb-1 text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

function TipRow({
  label,
  value,
  strong,
  color,
}: {
  label: string;
  value: number | null;
  strong?: boolean;
  color?: string;
}) {
  return (
    <p className="flex items-baseline justify-between gap-4 tabular-nums">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {color && <span aria-hidden className="size-2 rounded-full" style={{ background: color }} />}
        {label}
      </span>
      <span className={strong ? "text-label-sm text-foreground" : "text-foreground"}>
        {value === null ? "Sin stock" : formatCLP(value)}
      </span>
    </p>
  );
}

/** Burbuja a un lado del día apuntado: pasada la mitad se va a la izquierda para no salirse. */
function Tip({ x, width, top, children }: { x: number; width: number; top: number; children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute z-10"
      style={{ top, left: x, transform: x > width / 2 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
    >
      {children}
    </div>
  );
}

function Cursor({ x, h }: { x: number; h: number }) {
  return <line x1={x} x2={x} y1={0} y2={h} stroke="currentColor" strokeOpacity={0.2} pointerEvents="none" />;
}

function Dot({ x, y, color, r = 4 }: { x: number; y: number; color: string; r?: number }) {
  return <circle cx={x} cy={y} r={r} fill={color} stroke="var(--card)" strokeWidth={2} pointerEvents="none" />;
}

/**
 * La pastilla del más bajo: fondo de la tarjeta y borde, así la línea nunca la cruza. Va sobre el punto, unida por un
 * trazo corto; cerca de un borde se corre hacia adentro. Entra con un pop corto desde el punto al cambiar de período.
 */
function LowPill({ x, y, text, at }: { x: number; y: number; text: string; at: number }) {
  const w = textWidth(text) + 26;
  const shift = at > 0.8 ? -w + 14 : at < 0.2 ? -14 : -w / 2;
  return (
    <g
      pointerEvents="none"
      className="fade-in-0 zoom-in-95 animate-in duration-fast ease-out [transform-box:fill-box]"
      style={{ transformOrigin: `${-shift}px 100%` }}
    >
      <line x1={x} x2={x} y1={y - 6} y2={y - 14} stroke="currentColor" strokeOpacity={0.3} />
      <rect
        x={x + shift}
        y={y - 38}
        width={w}
        height={24}
        rx={12}
        fill="var(--card)"
        stroke="currentColor"
        strokeOpacity={0.12}
      />
      <circle cx={x + shift + 12} cy={y - 26} r={3} fill="var(--color-success)" />
      <text x={x + shift + 20} y={y - 22} fontSize={11} fill="currentColor">
        {text}
      </text>
    </g>
  );
}

/**
 * El gráfico de la ficha: el área bajo el mejor precio con transferencia, en escalones (cambia de un día a otro; una
 * curva inventaría subidas graduales), sin eje Y ni grilla, y una sola etiqueta: el más bajo del período. Las cifras
 * exactas van en la burbuja y en el resumen de abajo.
 */
export function PriceArea({
  days,
  best,
  card,
  stores,
  demoIndex,
}: {
  days: string[];
  best: (number | null)[];
  card: (number | null)[];
  stores: (string | null)[];
  demoIndex?: number;
}) {
  const id = useId();
  const { parentRef, width, height } = useParentSize({ debounceTime: 0 });
  const m = { top: 40, right: 16, bottom: 22, left: 16 };
  const w = Math.max(0, width - m.left - m.right);
  const h = Math.max(0, height - m.top - m.bottom);
  const x = scaleLinear({ domain: [0, days.length], range: [0, w] });
  const y = scaleLinear({ domain: bounds([best], 4000, 2000), range: [h, 0] });
  const [hover, handlers] = useHover(days.length, x, m.left);
  const at = hover ?? demoIndex ?? null;
  const pts = points(best);

  let min: number | null = null;
  for (const [i, v] of best.entries()) if (v !== null && (min === null || v < (best[min] ?? 0))) min = i;
  const minV = min === null ? null : (best[min] ?? null);

  return (
    // La clave reinicia el recorte que descubre el área de izquierda a derecha al cambiar de período.
    <div
      key={`${days[0]}-${days.length}`}
      ref={parentRef}
      className="relative h-full text-foreground motion-safe:animate-[chart-reveal_var(--transition-duration-base)_var(--ease-out)]"
    >
      {width > 0 && (
        <svg
          role="img"
          aria-label="Mejor precio día a día"
          width={width}
          height={height}
          className="block touch-pan-y overflow-visible"
          {...handlers}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.14} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>
          <g transform={`translate(${m.left},${m.top})`}>
            <line x1={0} x2={w} y1={h} y2={h} stroke="currentColor" strokeOpacity={0.1} />
            <AreaClosed<Pt>
              data={pts}
              x={(p) => x(p.i)}
              y={(p) => y(p.v ?? 0)}
              yScale={y}
              defined={defined}
              curve={curveStepAfter}
              fill={`url(#${id})`}
            />
            <LinePath<Pt>
              data={pts}
              x={(p) => x(p.i)}
              y={(p) => y(p.v ?? 0)}
              defined={defined}
              curve={curveStepAfter}
              stroke="currentColor"
              strokeWidth={2}
            />
            {at !== null && <Cursor x={x(at + 0.5)} h={h} />}
            {at !== null && best[at] != null && <Dot x={x(at + 0.5)} y={y(best[at] ?? 0)} color="currentColor" />}
            {min !== null && minV !== null && (
              <g key={days[min]}>
                <LowPill
                  x={x(min + 0.5)}
                  y={y(minV)}
                  text={`Más bajo ${formatCLP(minV)}`}
                  at={min / Math.max(1, days.length - 1)}
                />
                <Dot x={x(min + 0.5)} y={y(minV)} color="var(--color-success)" />
              </g>
            )}
            <DayTicks days={days} x={x} y={h + 16} width={w} />
          </g>
        </svg>
      )}
      {at !== null && (
        <Tip x={m.left + x(at + 0.5)} width={width} top={m.top - 8}>
          <TipBox title={dayLabel(days[at] ?? "")}>
            {best[at] == null ? (
              <p className="text-foreground">Ninguna tienda con stock</p>
            ) : (
              <>
                <TipRow label="Mejor precio" value={best[at] ?? null} strong />
                {card[at] != null && <TipRow label="Con tarjeta" value={card[at] ?? null} />}
                <p className="mt-1 text-muted-foreground">en {stores[at]}</p>
              </>
            )}
          </TipBox>
        </Tip>
      )}
    </div>
  );
}

/**
 * El mejor precio con eje Y (como línea, o como área tenue de fondo) y una línea por tienda, con una burbuja que lee
 * el día apuntado.
 */
export function LinesChart({
  days,
  best,
  lines,
  bestAs = "line",
  className,
}: {
  days: string[];
  best: (number | null)[];
  lines: Series[];
  bestAs?: "line" | "area";
  className?: string;
}) {
  const { parentRef, width, height } = useParentSize({ debounceTime: 0 });
  const m = { top: 8, right: 12, bottom: 22, left: 64 };
  const w = Math.max(0, width - m.left - m.right);
  const h = Math.max(0, height - m.top - m.bottom);
  const x = scaleLinear({ domain: [0, days.length], range: [0, w] });
  const y = scaleLinear({
    domain: bounds([best, ...lines.map((l) => l.values)], 2000, 2000),
    range: [h, 0],
    nice: true,
  });
  const [at, handlers] = useHover(days.length, x, m.left);
  const pts = points(best);
  const path = (values: (number | null)[], stroke: string, strokeWidth: number) => (
    <LinePath<Pt>
      data={points(values)}
      x={(p) => x(p.i)}
      y={(p) => y(p.v ?? 0)}
      defined={defined}
      curve={curveStepAfter}
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
  );

  return (
    <div ref={parentRef} className={cn("relative text-foreground", className)}>
      {width > 0 && (
        <svg
          role="img"
          aria-label="Precio por tienda día a día"
          width={width}
          height={height}
          className="block touch-pan-y"
          {...handlers}
        >
          <g transform={`translate(${m.left},${m.top})`}>
            {y.ticks(4).map((t) => (
              <g key={t}>
                <line x1={0} x2={w} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity={0.06} />
                <text
                  x={-10}
                  y={y(t)}
                  dy="0.32em"
                  textAnchor="end"
                  fontSize={11}
                  fill="currentColor"
                  fillOpacity={0.55}
                >
                  {compactCLP(t)}
                </text>
              </g>
            ))}
            {bestAs === "area" && (
              <AreaClosed<Pt>
                data={pts}
                x={(p) => x(p.i)}
                y={(p) => y(p.v ?? 0)}
                yScale={y}
                defined={defined}
                curve={curveStepAfter}
                fill="currentColor"
                fillOpacity={0.06}
                stroke="currentColor"
                strokeOpacity={0.3}
              />
            )}
            {lines.map((l) => (
              <g key={l.key}>{path(l.values, l.color, bestAs === "area" ? 2 : 1.5)}</g>
            ))}
            {bestAs === "line" && path(best, "currentColor", 2)}
            {at !== null && (
              <>
                <Cursor x={x(at + 0.5)} h={h} />
                {bestAs === "line" && best[at] != null && (
                  <Dot x={x(at + 0.5)} y={y(best[at] ?? 0)} color="currentColor" r={3.5} />
                )}
                {lines.map(
                  (l) =>
                    l.values[at] != null && (
                      <Dot key={l.key} x={x(at + 0.5)} y={y(l.values[at] ?? 0)} color={l.color} r={3.5} />
                    ),
                )}
              </>
            )}
            <DayTicks days={days} x={x} y={h + 16} width={w} />
          </g>
        </svg>
      )}
      {at !== null && (
        <Tip x={m.left + x(at + 0.5)} width={width} top={m.top}>
          <TipBox title={dayLabel(days[at] ?? "")}>
            <TipRow label="Mejor precio" value={best[at] ?? null} strong />
            {lines.map((l) => (
              <TipRow key={l.key} label={l.name} value={l.values[at] ?? null} color={l.color} />
            ))}
          </TipBox>
        </Tip>
      )}
    </div>
  );
}
