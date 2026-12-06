import type { Offer, PricePoint } from "@framerate/contracts";
import { IconArrowsMaximize, IconHelp, IconX } from "@tabler/icons-react";
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "~/shared/components/primitives/button";
import { Card } from "~/shared/components/primitives/card";
import { Dialog, DialogContent } from "~/shared/components/primitives/dialog";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import { bestOf, type HistoryDay, historyDays, type Period, type PriceKind } from "../utils/price-history";
import { FullHistory, periodOptions, Segmented } from "./full-history";

// Los gráficos (visx) van en su propio trozo: se descargan al montarse, no con la ficha. El hueco tiene la altura final.
const PriceArea = lazy(() => import("./price-chart").then((m) => ({ default: m.PriceArea })));

const dayFmt = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (day: string) => dayFmt.format(new Date(`${day}T12:00:00Z`)).replace(".", "");

type TourMark = (key: string) => Record<string, string | undefined>;

const TOUR_SEEN = "framerate:tutorial-grafico";

const TOUR: { targets: string[]; title: string; text: string; demo?: boolean }[] = [
  {
    targets: ["line"],
    title: "El mejor precio, día a día",
    text: "La línea es el precio más barato con transferencia entre las tiendas con stock. Va en escalones porque el precio cambia de un día a otro. El punto verde marca el más bajo del período: si hoy está cerca, es un buen momento.",
  },
  {
    targets: ["line"],
    title: "Lee cualquier día",
    text: "Pasa el mouse o desliza el dedo sobre el gráfico: te dice el precio de ese día, con tarjeta, y qué tienda lo tenía.",
    demo: true,
  },
  {
    targets: ["periods"],
    title: "Elige el período",
    text: "Compara contra el último mes o hasta los últimos 12 meses.",
  },
  {
    targets: ["expand"],
    title: "Compara tienda por tienda",
    text: "En pantalla completa ves todas las tiendas en una tabla: marca las que quieras para sumar su línea al gráfico, o cambia a precio con tarjeta.",
  },
];

/** Más bajo y más alto del mejor precio, con su día, y la mediana como precio habitual (desde una semana de datos). */
function stats(days: HistoryDay[], kind: PriceKind) {
  const vals = days.flatMap((d) => {
    const b = bestOf(d, kind);
    return b ? [{ v: b[kind], day: d.day }] : [];
  });
  if (vals.length === 0) return null;
  // Con empates manda el primer día, igual que las líneas punteadas del gráfico.
  const min = vals.reduce((a, b) => (b.v < a.v ? b : a));
  const max = vals.reduce((a, b) => (b.v > a.v ? b : a));
  const sorted = vals.map((x) => x.v).toSorted((a, b) => a - b);
  return { min, max, usual: vals.length >= 7 ? sorted[Math.floor(sorted.length / 2)] : undefined };
}

/**
 * Historial de precios de la ficha: el mejor precio de hoy y cuánto cambió, el gráfico del mejor precio día a día, el
 * resumen del período y dos ayudas: un tutorial que enseña a leerlo y una pantalla completa para comparar tiendas.
 */
export function PriceHistoryPanel({
  productName,
  history,
  offers,
  period,
  now,
  onPeriod,
}: {
  productName: string;
  history: PricePoint[];
  offers: Offer[];
  period: Period;
  now: number;
  onPeriod: (key: string) => void;
}) {
  const days = useMemo(() => historyDays(history, offers, period.days, now), [history, offers, period.days, now]);
  const [step, setStep] = useState<number | null>(null);
  const [full, setFull] = useState(false);
  const [unseen, setUnseen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setUnseen(!localStorage.getItem(TOUR_SEEN));
    } catch {}
  }, []);

  if (days.length === 0) return null;

  const current = step === null ? null : TOUR[step];
  const mark: TourMark = (key) => ({
    "data-tour": key,
    "data-tour-current": current?.targets.includes(key) ? "" : undefined,
  });
  const startTour = () => {
    setStep(0);
    setUnseen(false);
    try {
      localStorage.setItem(TOUR_SEEN, "1");
    } catch {}
  };

  const bests = days.map((d) => bestOf(d, "cash"));
  const today = bests.at(-1);
  const first = bests.find(Boolean);
  const firstDay = days[bests.findIndex(Boolean)]?.day ?? days[0]?.day ?? "";
  const delta = today && first ? today.cash - first.cash : 0;
  const s = stats(days, "cash");
  const followedSince = days[0]?.day ?? "";
  // Unos días de diferencia con el inicio del período no ameritan aviso.
  const coversPeriod = followedSince <= new Date(now - (period.days - 3) * 86_400_000).toISOString().slice(0, 10);

  return (
    <>
      <Card ref={rootRef} data-tour-active={current ? "" : undefined} className="relative gap-0 overflow-visible py-0">
        <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4">
          <div {...mark("header")} className="min-w-0">
            <p className="text-muted-foreground text-paragraph-xs">
              {today ? "Mejor precio hoy" : "Hoy ninguna tienda tiene stock"}
            </p>
            {today && (
              <>
                <p className="text-title-h5 text-foreground tabular-nums">{formatCLP(today.cash)}</p>
                <p className="text-muted-foreground text-paragraph-sm">
                  en {today.storeName}
                  {first && (
                    <span className={cn("ml-2 text-label-sm", delta < 0 ? "text-success" : "text-foreground")}>
                      {delta === 0
                        ? `sin cambios desde el ${dayLabel(firstDay)}`
                        : `${delta < 0 ? "bajó" : "subió"} ${formatCLP(Math.abs(delta))} desde el ${dayLabel(firstDay)}`}
                    </span>
                  )}
                </p>
              </>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={startTour} className="relative px-2 text-label-xs">
              <IconHelp className="size-4" />
              Cómo leerlo
              {unseen && (
                <span aria-hidden="true" className="absolute top-1 right-0.5 size-1.5 rounded-full bg-primary" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              {...mark("expand")}
              onClick={() => setFull(true)}
              aria-label="Ver en pantalla completa"
            >
              <IconArrowsMaximize />
            </Button>
          </div>
        </div>

        <div className="px-4 pt-3">
          <Segmented
            {...mark("periods")}
            className="flex w-full sm:inline-flex sm:w-auto"
            label="Período"
            options={periodOptions}
            value={period.key}
            onChange={onPeriod}
          />
        </div>

        <div {...mark("line")} className="h-52 pt-2">
          <Suspense fallback={null}>
            <PriceArea
              days={days.map((d) => d.day)}
              best={bests.map((b) => b?.cash ?? null)}
              card={days.map((d) => bestOf(d, "card")?.card ?? null)}
              stores={bests.map((b) => b?.storeName ?? null)}
              demoIndex={current?.demo ? Math.max(0, Math.floor(days.length * 0.6)) : undefined}
            />
          </Suspense>
        </div>

        {s && (
          <dl
            {...mark("stats")}
            className="mt-3 grid divide-y divide-foreground/[0.07] border-foreground/[0.07] border-t sm:grid-cols-3 sm:divide-x sm:divide-y-0"
          >
            <Stat label="Más bajo" value={s.min?.v} day={s.min?.day} />
            <Stat label="Habitual" value={s.usual} />
            <Stat label="Más alto" value={s.max?.v} day={s.max?.day} />
          </dl>
        )}
        {!coversPeriod && (
          <p
            {...mark("stats")}
            className="border-foreground/[0.07] border-t px-4 py-3 text-muted-foreground text-paragraph-xs"
          >
            Lo seguimos desde el {dayLabel(followedSince)}: con más días, los períodos largos se van llenando.
          </p>
        )}

        {current && step !== null && (
          <TourPopover rootRef={rootRef} step={step} onStep={setStep} onClose={() => setStep(null)} />
        )}
      </Card>

      <Dialog open={full} onOpenChange={setFull}>
        <DialogContent className="scrollbar-slim [&::-webkit-scrollbar-track]:my-4 max-h-[94dvh] w-[min(96vw,1180px)] max-w-none overflow-y-auto p-4 sm:p-6">
          <FullHistory
            productName={productName}
            days={days}
            offers={offers}
            period={period}
            onPeriod={onPeriod}
            onClose={() => setFull(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

// En teléfono, una línea por dato (etiqueta a la izquierda, valor a la derecha): tres cajas no caben con precios millonarios.
function Stat({ label, value, day }: { label: string; value?: number; day?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 px-4 py-2.5 sm:block sm:py-3">
      <dt className="text-muted-foreground text-paragraph-xs">{label}</dt>
      <dd className="ml-auto text-label-md text-foreground tabular-nums sm:ml-0">
        {value === undefined ? "Faltan datos" : formatCLP(value)}
      </dd>
      {day && <dd className="text-muted-foreground text-paragraph-xs">{dayLabel(day)}</dd>}
    </div>
  );
}

/**
 * Burbuja del tutorial: se ubica bajo (o sobre) la primera parte que explica el paso y se desliza al cambiar de paso.
 * Esc cierra; las flechas avanzan y retroceden.
 */
function TourPopover({
  rootRef,
  step,
  onStep,
  onClose,
}: {
  rootRef: React.RefObject<HTMLDivElement | null>;
  step: number;
  onStep: (step: number) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; above: boolean; moving: boolean } | null>(null);
  const s = TOUR[step];
  const last = step === TOUR.length - 1;

  useLayoutEffect(() => {
    const root = rootRef.current;
    const pop = ref.current;
    const target = root?.querySelector(`[data-tour="${s?.targets[0]}"]`);
    if (!root || !pop || !target) return;
    const r = root.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    const h = pop.offsetHeight;
    // Debajo de la parte si cabe en la pantalla (puede salirse del panel); si no, encima; si tampoco, adentro.
    let y = t.bottom - r.top + 10;
    if (t.bottom + 10 + h > window.innerHeight) y = t.top - r.top - h - 10;
    if (t.top - h - 10 < 0 && y < 0) y = Math.min(Math.max(t.top - r.top + 12, 8), r.height - h - 8);
    const x = Math.min(Math.max(t.left - r.left, 8), r.width - pop.offsetWidth - 8);
    // La primera ubicación es instantánea; sólo los pasos siguientes se deslizan.
    setPos((prev) => ({ x, y, above: y < t.top - r.top, moving: prev !== null && (prev.x !== x || prev.y !== y) }));
  }, [rootRef, s]);

  // Si la burbuja queda fuera de la pantalla (o bajo la barra del teléfono), se trae a la vista.
  useEffect(() => {
    if (pos) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [pos]);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && !last) onStep(step + 1);
      else if (e.key === "ArrowLeft" && step > 0) onStep(step - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, last, onStep, onClose]);

  if (!s) return null;
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Cómo leer el gráfico, paso ${step + 1} de ${TOUR.length}`}
      tabIndex={-1}
      className={cn(
        "absolute top-0 left-0 z-20 scroll-mt-20 scroll-mb-24 sm:scroll-mb-4 w-72 max-w-[calc(100%-16px)] rounded-2xl border border-border bg-card p-4 outline-none",
        pos?.moving && "transition-[translate] duration-base ease-in-out",
        pos ? "animate-in fade-in-0 zoom-in-95 ease-out" : "invisible",
        // Crece desde la parte que explica: arriba de la burbuja si va debajo, abajo si va encima.
        pos?.above ? "origin-bottom-left" : "origin-top-left",
      )}
      style={pos ? { translate: `${pos.x}px ${pos.y}px` } : undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium text-foreground text-sm">{s.title}</p>
        <Button variant="ghost" size="icon-xs" onClick={onClose} aria-label="Cerrar tutorial" className="-mt-1 -mr-1">
          <IconX />
        </Button>
      </div>
      <p className="mt-1.5 text-muted-foreground text-sm leading-relaxed">{s.text}</p>
      <div className="mt-3 flex items-center gap-2">
        <div className="flex gap-1" aria-hidden="true">
          {TOUR.map((t, i) => (
            <span
              key={t.title}
              className={cn(
                "h-1.5 rounded-full transition-colors",
                i === step ? "w-4 bg-foreground" : "w-1.5 bg-border",
              )}
            />
          ))}
        </div>
        <div className="ml-auto flex gap-1">
          {step > 0 && (
            <Button variant="ghost" size="sm" onClick={() => onStep(step - 1)}>
              Atrás
            </Button>
          )}
          <Button type="button" size="sm" onClick={() => (last ? onClose() : onStep(step + 1))}>
            {last ? "Listo" : "Siguiente"}
          </Button>
        </div>
      </div>
    </div>
  );
}
