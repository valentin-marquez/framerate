import type { PriceAlert } from "@framerate/contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Card, CardContent } from "~/shared/components/primitives/card";
import { ApiError } from "~/shared/lib/api";
import { PriceAlertRow } from "./price-alert";
import { PriceAlertList } from "./price-alert-list";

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
export const ListaVacia: Story = { name: "Ajustes: sin alertas", render: () => <ListDemo initial={[]} /> };
