import { useState } from "react";
import { useSearchParams } from "react-router";
import { formatCLP } from "~/shared/utils/format";
import { useVariant, VariantPicker } from "../components/variant-picker";
import { Dialogo } from "./dialogo";
import { Linea } from "./linea";
import { Regla } from "./regla";
import { type AlertError, type AlertState, PRODUCT, SCENARIOS, type Scenario, useAlert } from "./shared";

/** Sólo existe en desarrollo: en producción la ruta responde 404. */
export function loader() {
  if (!import.meta.env.DEV) throw new Response(null, { status: 404 });
  return null;
}

export const meta = () => [{ title: "Prototipo: alerta de precio" }, { name: "robots", content: "noindex" }];

const VARIANTS = [
  { name: "Línea", Control: Linea },
  { name: "Diálogo", Control: Dialogo },
  { name: "Regla", Control: Regla },
];

const OFFERS = [
  ["SP Digital", 649_990],
  ["PC Factory", 659_990],
  ["Winpy", 672_490],
] as const;

type Control = (props: { alert: AlertState; open: boolean }) => React.ReactNode;

function Stage({ Control, scenario }: { Control: Control; scenario: Scenario }) {
  const [params] = useSearchParams();
  const alert = useAlert(scenario, {
    target: Number(params.get("alerta")) || null,
    error: params.get("error") as AlertError | null,
  });
  return <Control alert={alert} open={params.has("abierto")} />;
}

export default function AlertPrototype() {
  const [run, setRun] = useState(0);
  const replay = () => setRun((n) => n + 1);
  const [current, select] = useVariant(VARIANTS.length, replay);
  const [params] = useSearchParams();
  const [scenario, setScenario] = useState<Scenario>((params.get("s") as Scenario) ?? "normal");

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pt-8 pb-32 md:px-6">
      <label className="mb-6 flex w-fit items-center gap-2 rounded-lg border border-border border-dashed px-3 py-2 text-muted-foreground text-paragraph-xs">
        Simular
        <select
          value={scenario}
          onChange={(e) => setScenario(e.target.value as Scenario)}
          className="cursor-pointer bg-transparent text-foreground text-label-xs"
        >
          {Object.entries(SCENARIOS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex aspect-square items-center justify-center rounded-2xl bg-card p-8">
          <img
            src="https://cdn.framerate.cl/products/244c6adc65a58454b56d868ed036ec8b.webp"
            alt=""
            className="max-h-full object-contain"
          />
        </div>
        <div className="space-y-6">
          <header className="space-y-1">
            <p className="text-muted-foreground text-paragraph-sm">Tarjetas de video</p>
            <h1 className="text-foreground text-title-h4">{PRODUCT}</h1>
          </header>

          <Stage key={`${current}-${run}`} Control={VARIANTS[current].Control} scenario={scenario} />

          <section className="space-y-3">
            <h2 className="text-foreground text-label-lg">Disponible en 3 tiendas</h2>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {OFFERS.map(([store, price]) => (
                <li key={store} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="text-foreground text-label-sm">{store}</span>
                  <span className="text-foreground text-label-sm tabular-nums">{formatCLP(price)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <VariantPicker names={VARIANTS.map((v) => v.name)} current={current} onSelect={select} onReplay={replay} />
    </main>
  );
}
