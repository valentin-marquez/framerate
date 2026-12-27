import type { Meta, StoryObj } from "@storybook/react-vite";
import { IconBell, IconBellCheck, IconExternalLink, IconReceipt, IconTrash, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Button } from "~/shared/components/primitives/button";
import { Card, CardContent } from "~/shared/components/primitives/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/shared/components/primitives/input-group";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";

/**
 * Composiciones A, B y C del control de alerta de precio (#255), para elegir antes de construirlo. Son maquetas
 * estáticas con las primitivas reales: la elegida reemplaza este archivo por las historias del componente.
 */
const meta = { title: "Prototipos/Alerta de precio", parameters: { layout: "padded" } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const TODAY = 649_990;
const LOWEST = 589_990;
const TARGET = 599_990;

function PriceField({ value, className }: { value: number; className?: string }) {
  return (
    <InputGroup className={className}>
      <InputGroupAddon>$</InputGroupAddon>
      <InputGroupInput
        inputMode="numeric"
        aria-label="Precio objetivo"
        defaultValue={value.toLocaleString("es-CL")}
        className="tabular-nums"
      />
    </InputGroup>
  );
}

function Suggestion({ label, price }: { label: string; price: number }) {
  return (
    <button
      type="button"
      className="cursor-pointer rounded-full border border-border px-2.5 py-1 text-label-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      {label} <span className="text-foreground tabular-nums">{formatCLP(price)}</span>
    </button>
  );
}

/** La tarjeta de precio de la ficha, con lo justo para ver dónde cae el control. */
function PriceCard({ actions, below }: { actions?: ReactNode; below?: ReactNode }) {
  return (
    <Card role="region" aria-label="Precio" className="max-w-3xl">
      <CardContent className="grid gap-5 pt-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
        <div>
          <p className="text-muted-foreground text-paragraph-xs">Mejor precio hoy, en SP Digital</p>
          <p className="text-title-h3 text-foreground tabular-nums">{formatCLP(TODAY)}</p>
          <p className="text-muted-foreground text-paragraph-sm">Con transferencia</p>
        </div>
        <div className="space-y-3 sm:pb-1">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5 text-foreground text-label-xs">
              Precio normal
            </span>
            <span className="order-last basis-full text-muted-foreground text-paragraph-xs">
              Comparado con los últimos 3 meses.
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="relative h-1.5 rounded-full bg-gradient-to-r from-success/60 via-foreground/15 to-destructive/60">
              <span className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2 left-[55%] size-3.5 rounded-full border-2 border-card bg-foreground" />
            </div>
            <div className="flex justify-between text-muted-foreground text-paragraph-xs tabular-nums">
              <span>Más bajo {formatCLP(LOWEST)}</span>
              <span>Más alto {formatCLP(699_990)}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button size="lg" className="flex-1 sm:flex-none">
            Ir a SP Digital
            <IconExternalLink className="size-4" />
          </Button>
          <Button variant="secondary" size="lg" className="flex-1 gap-1.5 sm:flex-none">
            <IconReceipt className="size-4" />
            Agregar a cotización
          </Button>
          {actions}
        </div>
        {below && <div className="sm:col-span-2">{below}</div>}
      </CardContent>
    </Card>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-label-sm text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

const AlertButton = ({ active }: { active?: boolean }) => (
  <Button variant="secondary" size="lg" className="flex-1 gap-1.5 sm:flex-none">
    {active ? <IconBellCheck className="size-4 text-success" /> : <IconBell className="size-4" />}
    {active ? `Alerta en ${formatCLP(TARGET)}` : "Crear alerta"}
  </Button>
);

export const A: Story = {
  name: "A. Botón con diálogo",
  render: () => (
    <div className="space-y-8">
      <Step title="En la ficha: un tercer botón junto a Agregar a cotización">
        <PriceCard actions={<AlertButton />} />
      </Step>
      <Step title="Al tocarlo: el mismo diálogo de Agregar a cotización">
        <div className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-card">
          <header className="flex items-center justify-between gap-3 border-border border-b bg-muted/30 px-4 py-3">
            <div className="min-w-0">
              <h2 className="font-medium text-foreground text-sm">Crear alerta</h2>
              <p className="mt-0.5 truncate text-muted-foreground text-xs">MSI GeForce RTX 5070 Ventus 2X OC 12GB</p>
            </div>
            <IconX className="size-4 text-muted-foreground" />
          </header>
          <div className="space-y-4 p-4">
            <div className="space-y-2">
              <p className="text-foreground text-label-sm">Avísame cuando baje de</p>
              <PriceField value={TARGET} />
              <div className="flex flex-wrap gap-1.5">
                <Suggestion label="5 % menos" price={617_490} />
                <Suggestion label="Más bajo en 3 meses" price={LOWEST} />
              </div>
            </div>
            <p className="text-muted-foreground text-paragraph-xs">
              Hoy está a {formatCLP(TODAY)}. Te escribimos una vez a ana@correo.cl cuando llegue a ese precio.
            </p>
            <Button className="w-full">Crear alerta</Button>
          </div>
        </div>
      </Step>
      <Step title="Con la alerta creada">
        <PriceCard actions={<AlertButton active />} />
      </Step>
    </div>
  ),
};

export const B: Story = {
  name: "B. Línea fija en la tarjeta de precio",
  render: () => (
    <div className="space-y-8">
      <Step title="En la ficha: siempre a la vista, bajo los botones, sin abrir nada">
        <PriceCard
          below={
            <div className="flex flex-wrap items-center gap-2 border-border border-t pt-4">
              <p className="flex items-center gap-1.5 text-foreground text-label-sm">
                <IconBell className="size-4 text-muted-foreground" />
                Avísame si baja de
              </p>
              <PriceField value={TARGET} className="w-36" />
              <Button variant="secondary">Crear alerta</Button>
            </div>
          }
        />
      </Step>
      <Step title="Con la alerta creada">
        <PriceCard
          below={
            <div className="flex flex-wrap items-center gap-2 border-border border-t pt-4">
              <p className="flex items-center gap-1.5 text-foreground text-label-sm">
                <IconBellCheck className="size-4 text-success" />
                Te avisamos por correo si baja de <span className="tabular-nums">{formatCLP(TARGET)}</span>
              </p>
              <Button variant="ghost" size="sm" className="ml-auto">
                Cambiar
              </Button>
              <Button variant="ghost" size="sm">
                Quitar
              </Button>
            </div>
          }
        />
      </Step>
    </div>
  ),
};

export const C: Story = {
  name: "C. Un toque, con el precio sugerido",
  render: () => (
    <div className="space-y-8">
      <Step title="En la ficha: el botón ya trae el precio (el más bajo de los 3 meses) y crea la alerta al tocarlo">
        <PriceCard
          actions={
            <Button variant="secondary" size="lg" className="flex-1 gap-1.5 sm:flex-none">
              <IconBell className="size-4" />
              Avisarme si baja a {formatCLP(LOWEST)}
            </Button>
          }
        />
      </Step>
      <Step title="Con la alerta creada: el precio se ajusta ahí mismo, sin diálogo">
        <PriceCard
          below={
            <div className="flex flex-wrap items-center gap-2 border-border border-t pt-4">
              <p className="flex items-center gap-1.5 text-foreground text-label-sm">
                <IconBellCheck className="size-4 text-success" />
                Te avisamos por correo si baja de
              </p>
              <PriceField value={LOWEST} className="w-36" />
              <Button variant="ghost" size="sm" className="ml-auto">
                Quitar
              </Button>
            </div>
          }
        />
      </Step>
    </div>
  ),
};

const rows = [
  { name: "MSI GeForce RTX 5070 Ventus 2X OC 12GB", target: 599_990, today: 649_990 as number | null },
  { name: "AMD Ryzen 7 9800X3D", target: 450_000, today: 469_990 as number | null },
  { name: "Kingston Fury Beast DDR5 32GB (2x16GB) 6000MHz CL30", target: 110_000, today: null },
  { name: "Samsung 990 Pro 2TB NVMe", target: 180_000, today: 174_990 as number | null, notified: "20 de diciembre" },
];

export const Lista: Story = {
  name: "Lista de alertas en ajustes",
  render: () => (
    <div className="max-w-3xl space-y-4">
      <header className="space-y-1">
        <h2 className="text-foreground text-title-h5">Alertas de precio</h2>
        <p className="text-muted-foreground text-paragraph-sm">
          Te escribimos una vez por correo cuando un producto llega a tu precio. 3 de 20 activas.
        </p>
      </header>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {rows.map((row) => (
          <li key={row.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:flex-nowrap">
            <div className="size-12 shrink-0 rounded-lg bg-muted" />
            <div className="min-w-0 flex-1 basis-40">
              <p className="truncate text-foreground text-label-sm">{row.name}</p>
              <p className={cn("text-paragraph-xs", row.notified ? "text-success" : "text-muted-foreground")}>
                {row.notified
                  ? `Te avisamos el ${row.notified}, a ${formatCLP(row.today ?? 0)}`
                  : row.today === null
                    ? "Sin stock por ahora"
                    : `Faltan ${formatCLP(row.today - row.target)} para tu precio`}
              </p>
            </div>
            <dl className="flex gap-5 text-right tabular-nums">
              <div>
                <dt className="text-muted-foreground text-paragraph-xs">Tu precio</dt>
                <dd className="text-foreground text-label-sm">{formatCLP(row.target)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-paragraph-xs">Hoy</dt>
                <dd className="text-foreground text-label-sm">
                  {row.today === null ? "Sin stock" : formatCLP(row.today)}
                </dd>
              </div>
            </dl>
            <Button variant="ghost" size="icon" aria-label={`Quitar la alerta de ${row.name}`}>
              <IconTrash className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  ),
};
