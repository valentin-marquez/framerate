import type { FilterAlert as FilterAlertItem, PriceAlert } from "@framerate/contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Card, CardContent } from "~/shared/components/primitives/card";
import { ApiError } from "~/shared/lib/api";
import { FilterAlert } from "./filter-alert";
import { PriceAlertRow, SEARCH_COPY } from "./price-alert";
import { FilterAlertList, PriceAlertList } from "./price-alert-list";

const meta = { title: "Producto/Alerta de precio", parameters: { layout: "padded" } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const wait = () => new Promise((resolve) => setTimeout(resolve, 600));

/** La línea dentro de una tarjeta como la de precio, con una API de mentira que tarda 600 ms. */
function Demo({
  target: initial = null,
  today = 649_990,
  loggedIn = true,
  fail,
}: {
  target?: number | null;
  today?: number | null;
  loggedIn?: boolean;
  fail?: ApiError;
}) {
  const [target, setTarget] = useState(initial);
  return (
    <Card className="max-w-3xl">
      <CardContent className="pt-5">
        <PriceAlertRow
          today={today}
          suggested={589_990}
          target={target}
          loggedIn={loggedIn}
          onSave={async (next) => {
            await wait();
            if (fail) throw fail;
            setTarget(next);
          }}
          onRemove={async () => {
            await wait();
            setTarget(null);
          }}
        />
      </CardContent>
    </Card>
  );
}

export const SinAlerta: Story = { name: "Ficha: sin alerta", render: () => <Demo /> };
export const ConAlerta: Story = { name: "Ficha: con alerta", render: () => <Demo target={599_990} /> };
export const SinSesion: Story = {
  name: "Ficha: sin sesión (pide entrar al crear)",
  render: () => <Demo loggedIn={false} />,
};
export const SinStock: Story = { name: "Ficha: producto sin stock", render: () => <Demo today={null} /> };
export const Tope: Story = {
  name: "Ficha: la API responde que ya hay 20 alertas",
  render: () => <Demo fail={new ApiError(409, "", null, "price_alert_limit")} />,
};
export const Falla: Story = {
  name: "Ficha: falla al guardar",
  render: () => <Demo fail={new ApiError(500, "")} />,
};

// Estados a los que se llega tocando: la historia hace el toque.
export const Cambiando: Story = {
  name: "Ficha: cambiando el precio",
  render: () => <Demo target={599_990} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Cambiar" }));
  },
};
export const PideEntrar: Story = {
  name: "Ficha: sin sesión, después de pedir la alerta",
  render: () => <Demo loggedIn={false} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Crear alerta" }));
  },
};
export const TopeAvisado: Story = {
  name: "Ficha: aviso del tope de 20 alertas",
  render: () => <Demo fail={new ApiError(409, "", null, "price_alert_limit")} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Crear alerta" }));
    await canvas.findByRole("alert");
  },
};
// Peor caso de /emil:break-ui: precios de ocho dígitos, que es el tope de la API, también en 288 px de ancho.
export const PeorCasoFicha: Story = {
  name: "Peor caso: ficha con precios de ocho dígitos",
  render: () => (
    <div className="space-y-4">
      <Demo today={12_999_990} target={11_999_990} />
      <div className="w-[288px]">
        <Demo today={12_999_990} target={11_999_990} />
      </div>
    </div>
  ),
};

const alert = (id: number, name: string, targetPrice: number, bestPrice: number | null): PriceAlert => ({
  product: { id, slug: `producto-${id}`, name, imageUrl: null, bestPrice },
  targetPrice,
  createdAt: "2026-12-01T12:00:00.000Z",
  notifiedAt: null,
  notifiedPrice: null,
});

const alerts: PriceAlert[] = [
  {
    ...alert(1, "ASUS Dual Radeon RX 9060 XT 16GB", 599_990, 649_990),
    product: {
      id: 1,
      slug: "asus-dual-radeon-rx-9060-xt-16gb",
      name: "ASUS Dual Radeon RX 9060 XT 16GB",
      imageUrl: "https://cdn.framerate.cl/products/244c6adc65a58454b56d868ed036ec8b.webp",
      bestPrice: 649_990,
    },
  },
  alert(2, "AMD Ryzen 7 9800X3D", 450_000, 469_990),
  alert(3, "Kingston Fury Beast DDR5 32GB (2x16GB) 6000MHz CL30", 110_000, null),
  alert(4, "Crucial T500 1TB NVMe", 95_000, 92_990),
  {
    ...alert(5, "Samsung 990 Pro 2TB NVMe", 180_000, 174_990),
    notifiedAt: "2026-12-20T15:00:00.000Z",
    notifiedPrice: 174_990,
  },
];

function ListDemo({ initial }: { initial: PriceAlert[] }) {
  const [list, setList] = useState(initial);
  return (
    <div className="mx-auto max-w-3xl">
      <PriceAlertList alerts={list} onRemove={(removed) => setList(list.filter((a) => a !== removed))} />
    </div>
  );
}

export const Lista: Story = {
  name: "Ajustes: activas, sin stock, por avisar y cumplida",
  render: () => <ListDemo initial={alerts} />,
};
// Nombres como los publican las tiendas, el objetivo mínimo y el máximo, una foto rota, un aviso del año pasado sin
// precio guardado y dos productos con el mismo nombre.
const worst: PriceAlert[] = [
  alert(
    11,
    "Tarjeta de Video Gigabyte AORUS GeForce RTX 5090 XTREME WATERFORCE WB 32G GDDR7 (GV-N5090AORUSX-WB-32GD) + Soporte anti-pandeo",
    3_899_990,
    4_299_990,
  ),
  alert(12, "SSD", 1, 9_990),
  alert(13, "GV-N5090AORUSX-WB-32GD/GV-N5090AORUSX-WB-32GD-REV2.0/GV-N5090AORUSX-WB-32GD-REV2.1", 99_999_999, null),
  {
    ...alert(14, "Kit <b>2x16GB</b> DDR5 &amp; RGB", 110_000, 104_990),
    product: {
      id: 14,
      slug: "kit",
      name: "Kit <b>2x16GB</b> DDR5 &amp; RGB",
      imageUrl: "https://cdn.framerate.cl/products/no-existe.webp",
      bestPrice: 104_990,
    },
  },
  { ...alert(15, "Samsung 990 Pro 2TB NVMe", 180_000, 174_990), notifiedAt: "2025-12-31T02:30:00.000Z" },
  alert(16, "Samsung 990 Pro 2TB NVMe", 175_000, 189_990),
];

export const PeorCasoLista: Story = {
  name: "Peor caso: lista",
  render: () => <ListDemo initial={worst} />,
};
export const UnaAlerta: Story = { name: "Ajustes: una sola alerta", render: () => <ListDemo initial={[alerts[1]]} /> };
export const MuchasAlertas: Story = {
  name: "Peor caso: 20 activas y 40 cumplidas",
  render: () => (
    <ListDemo
      initial={Array.from({ length: 60 }, (_, i) => ({
        ...alert(100 + i, `Producto ${i + 1}`, 100_000 + i * 1_000, 120_000),
        ...(i >= 20 && { notifiedAt: "2026-11-02T15:00:00.000Z", notifiedPrice: 99_990 }),
      }))}
    />
  ),
};
export const ListaVacia: Story = { name: "Ajustes: sin alertas", render: () => <ListDemo initial={[]} /> };

// Alerta sobre una búsqueda (#257): el mismo control dentro del diálogo que abre el botón junto al orden.

function SearchDemo({
  target: initial = null,
  today = 24_990,
  loggedIn = true,
  width = "w-64",
}: {
  target?: number | null;
  today?: number | null;
  loggedIn?: boolean;
  width?: string;
}) {
  const [target, setTarget] = useState(initial);
  return (
    <div className={`${width} space-y-1.5 rounded-3xl bg-card p-4`}>
      <PriceAlertRow
        copy={SEARCH_COPY}
        today={today}
        suggested={today === null ? 0 : 23_740}
        target={target}
        loggedIn={loggedIn}
        onSave={async (next) => {
          await wait();
          setTarget(next);
        }}
        onRemove={async () => {
          await wait();
          setTarget(null);
        }}
      />
      {loggedIn && (
        <p className="min-h-4 text-muted-foreground text-paragraph-xs">
          {today === null ? "Hoy nada con stock cumple estos filtros." : "Lo más barato hoy: $24.990"}
        </p>
      )}
    </div>
  );
}

export const Busqueda: Story = { name: "Búsqueda: sin alerta", render: () => <SearchDemo /> };
export const BusquedaConAlerta: Story = {
  name: "Búsqueda: con alerta",
  render: () => <SearchDemo target={20_000} />,
};
export const BusquedaSinResultados: Story = {
  name: "Búsqueda: nada cumple hoy",
  render: () => <SearchDemo today={null} />,
};
export const BusquedaSinSesion: Story = {
  name: "Búsqueda: sin sesión",
  render: () => <SearchDemo loggedIn={false} today={null} />,
};
// El ancho útil del diálogo en un teléfono de 320 px, con el objetivo más largo que acepta la API.
export const BusquedaAngosta: Story = {
  name: "Búsqueda: 288 px con ocho dígitos",
  render: () => <SearchDemo target={99_999_990} today={null} width="w-72" />,
};
export const BusquedaCambiando: Story = {
  name: "Búsqueda: cambiando el precio",
  render: () => <SearchDemo target={20_000} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Cambiar" }));
  },
};

// El componente conectado, sin sesión: el botón de la barra de la lista y el diálogo que abre.
export const BusquedaDialogo: Story = {
  name: "Búsqueda: botón junto al orden y su diálogo",
  render: () => (
    <div className="flex items-center gap-3">
      <span className="rounded-lg border border-border px-3 py-1.5 text-paragraph-sm">Más populares</span>
      <FilterAlert
        category="memorias-ram"
        params={new URLSearchParams("spec=type:ddr4&spec=casLatency:16&brand=kingston")}
        total={12}
      />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Avísame si baja" }));
  },
};

const searches: FilterAlertItem[] = [
  {
    id: 1,
    category: "ram",
    filters: "spec=casLatency%3A16&spec=modules%3A1&spec=type%3Addr4",
    targetPrice: 20_000,
    createdAt: "2026-12-27T08:00:00.000Z",
    cheapest: {
      slug: "adata-xpg-gammix-d35-8gb-3200mhz",
      name: "ADATA XPG Gammix D35 8GB",
      imageUrl: null,
      price: 24_990,
    },
    notifiedAt: null,
    notifiedPrice: null,
    notifiedProduct: null,
  },
  {
    id: 2,
    category: "gpu",
    filters: "brand=asus&brand=msi&minPrice=300000&spec=vram%3A16",
    targetPrice: 450_000,
    createdAt: "2026-12-26T08:00:00.000Z",
    cheapest: null,
    notifiedAt: null,
    notifiedPrice: null,
    notifiedProduct: null,
  },
  {
    id: 3,
    category: "ssd",
    filters: "",
    targetPrice: 30_000,
    createdAt: "2026-12-20T08:00:00.000Z",
    cheapest: null,
    notifiedAt: "2026-12-22T15:47:00.000Z",
    notifiedPrice: 29_990,
    notifiedProduct: { slug: "kingston-nv3-500gb", name: "Kingston NV3 500GB NVMe" },
  },
];

function SearchListDemo({ initial }: { initial: FilterAlertItem[] }) {
  const [list, setList] = useState(initial);
  return (
    <div className="max-w-3xl">
      <FilterAlertList alerts={list} onRemove={(alert) => setList((l) => l.filter((a) => a.id !== alert.id))} />
    </div>
  );
}

export const ListaBusquedas: Story = {
  name: "Ajustes: búsquedas (activa, sin resultados y cumplida)",
  render: () => <SearchListDemo initial={searches} />,
};
export const ListaBusquedasVacia: Story = {
  name: "Ajustes: sin búsquedas",
  render: () => <SearchListDemo initial={[]} />,
};
