import type { Category, QuoteCompatibility, QuoteDetail, QuoteItem, QuoteSlot } from "@framerate/contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import QuoteRoute from "~/features/quote/pages/quote-details";
import { Button } from "~/shared/components/primitives/button";
import { quoteKeys } from "~/shared/lib/query-keys";
import { sessions } from "~/shared/storybook/fixtures";
import { withQueryData } from "~/shared/storybook/with-query-data";
import { highEndCondense, lowEndCondense } from "./condense-options.fixtures";
import { CondenseStoresDialog } from "./condense-stores-dialog";
import { CreateQuoteDialog } from "./create-quote-dialog";
import { QuoteActions } from "./quote-actions";
import { CompatibilityList } from "./quote-compatibility";

const meta = { title: "Cotización/Página", parameters: { layout: "padded" } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => {};

const author = { username: "ana", displayName: "Ana Pérez", avatarUrl: null };

const img = (hash: string) => `https://cdn.framerate.cl/products/${hash}.webp`;

const store = (slug: string, name: string, icon: string | null) => ({
  slug,
  name,
  url: `https://${slug}.cl`,
  iconUrl: icon && `https://cdn.framerate.cl/stores/${slug}/icon-${icon}.webp`,
});
const STORES = [
  store("tectec", "TecTec", null),
  store("tekmachine", "Tekmachine", "1c0a913bd6"),
  store("myshop", "MyShop", "91cb99befc"),
  store("sandos", "Sandos", "88f1a78f7d"),
  store("tecnomas", "Tecnomas", "08e88b949e"),
];

const item = (
  id: number,
  slot: QuoteSlot,
  category: Category,
  name: string,
  brand: string,
  priceCash: number | null,
  {
    isSelected = true,
    quantity = 1,
    specs = [],
    image = null,
  }: { isSelected?: boolean; quantity?: number; specs?: string[]; image?: string | null } = {},
): QuoteItem => ({
  id,
  slot,
  quantity,
  isSelected,
  note: null,
  chosenListingId: null,
  product: { id, slug: `producto-${id}`, name, brand, category, imageUrl: image && img(image) },
  offer:
    priceCash === null
      ? null
      : {
          id: id * 10,
          store: STORES[id % STORES.length],
          url: `https://${STORES[id % STORES.length].slug}.cl/p/${id}`,
          priceCash,
          priceCard: Math.round(priceCash * 1.05),
        },
  specs: isSelected ? specs : [],
});

const items = [
  item(1, "cpu", "cpu", "AMD Ryzen 7 7800X3D", "AMD", 389_990, {
    specs: ["AM5", "8 núcleos", "120 W"],
    image: "b8cc4a3bcbd86e31a93b7e2213d08fc6",
  }),
  item(7, "motherboard", "motherboard", "ASUS Prime B760M-A", "ASUS", 155_990, {
    specs: ["LGA1700", "DDR4", "mATX", "4 slots"],
    image: "412e6c86101100bbfb2a27f8233c1e73",
  }),
  item(4, "ram", "ram", "Kingston Fury Beast 16GB DDR5 5600 CL36", "Kingston", 69_990, {
    quantity: 2,
    specs: ["DDR5", "5600 MT/s"],
    image: "f5ed35c4a6c79d03a9bbf1609603c284",
  }),
  item(2, "gpu", "gpu", "ASUS Dual GeForce RTX 5070 12GB OC Edition", "ASUS", 649_990, {
    specs: ["12 GB", "250 W", "227 mm"],
    image: "ce0fa4e704c8f0779f93edb365aeb61b",
  }),
  item(3, "gpu", "gpu", "Sapphire Pulse RX 7800 XT 16GB", "Sapphire", 549_990, { isSelected: false }),
  item(6, "psu", "psu", "Corsair RM850e 850W 80PLUS Gold", "Corsair", null, {
    specs: ["850 W", "Gold", "Modular"],
    image: "80b7aefb73114f0cd2cd91e0d132e5e0",
  }),
  item(8, "case", "case", "Cougar CFV235", "Cougar", 99_970, {
    specs: ["Hasta mATX"],
    image: "c11d646b288a285e75492e99b5d889d9",
  }),
  item(5, "storage", "ssd", "Kingston NV3 1TB M.2 2280 NVMe PCIe 4.0 Gen4 x4", "Kingston", 54_990, {
    specs: ["1 TB", "NVMe", "PCIe 4.0"],
    image: "98ba956dc7f6208167f70eaa0127faba",
  }),
];

const compatibility: QuoteCompatibility = {
  status: "incompatible",
  estimatedWatts: 445,
  checks: [
    {
      rule: "socket",
      result: "incompatible",
      itemIds: [1, 7],
      message: "El procesador es AM5 y la placa LGA1700: no calzan.",
    },
    { rule: "memory_type", result: "incompatible", itemIds: [4, 7], message: "La RAM es DDR5 y la placa usa DDR4." },
    {
      rule: "cooler_missing",
      result: "warning",
      itemIds: [1],
      message: "El procesador no trae cooler: agrega uno a la cotización.",
    },
    {
      rule: "gpu_length",
      result: "unknown",
      itemIds: [2, 8],
      message: "No sabemos el largo máximo de tarjeta de Cougar CFV235.",
    },
    { rule: "memory_slots", result: "ok", itemIds: [4, 7], message: "Son 2 módulos y la placa tiene 4 slots." },
    { rule: "board_case", result: "ok", itemIds: [7, 8], message: "La placa MATX entra en el gabinete." },
    {
      rule: "psu_wattage",
      result: "ok",
      itemIds: [6, 1, 2],
      message: "La fuente de 850 W cubre los 445 W estimados.",
    },
  ],
};
const unchecked: QuoteCompatibility = { status: "unknown", checks: [], estimatedWatts: null };
const total = (pick: "priceCash" | "priceCard") =>
  items.reduce((sum, i) => (i.isSelected && i.offer ? sum + i.offer[pick] * i.quantity : sum), 0);

const quote: QuoteDetail = {
  id: "K7M2X9QPTV",
  name: "PC gamer 1440p",
  description: null,
  visibility: "public",
  itemCount: items.filter((i) => i.isSelected).length,
  likeCount: 12,
  likedByMe: false,
  author,
  createdAt: "2026-09-20T12:00:00.000Z",
  updatedAt: "2026-09-28T15:00:00.000Z",
  items,
  totals: { cash: total("priceCash"), card: total("priceCard") },
  compatibility,
};

/** El componente abierto pide las ofertas del producto: aquí sólo la que ya trae la cotización. */
const offersOf = (detail: QuoteDetail): [readonly unknown[], unknown][] =>
  detail.items.flatMap((i) =>
    i.offer
      ? [
          [
            ["product-offers", i.product.slug],
            [{ ...i.offer, title: i.product.name, inStock: true, stockQuantity: null, lastSeenAt: detail.updatedAt }],
          ],
        ]
      : [],
  );

/** La página real, con la cotización como si viniera del loader. */
const page = (detail: QuoteDetail) => () => (
  <QuoteRoute {...({ loaderData: { quote: detail } } as unknown as Parameters<typeof QuoteRoute>[0])} />
);

const withPinned: QuoteDetail = {
  ...quote,
  description: "Para jugar en 1440p a más de 144 FPS. Ryzen 7 7800X3D y RTX 5070, con espacio para crecer.",
  items: quote.items.map((i) => (i.id === 1 ? { ...i, chosenListingId: i.offer?.id ?? null } : i)),
};

const visitor = { ...sessions.user, user: { ...sessions.user.user, username: "beto" } };

/** Toca la fila de la tarjeta de video para ver la alternativa guardada; el procesador tiene la tienda fijada a mano. */
export const Dueno: Story = {
  name: "Dueño con alternativas y una tienda fijada",
  parameters: { layout: "fullscreen", session: sessions.user },
  decorators: [withQueryData([...offersOf(withPinned), [quoteKeys.condense(quote.id), highEndCondense]])],
  render: page(withPinned),
};

export const Visitante: Story = {
  name: "Visitante",
  parameters: { layout: "fullscreen", session: visitor },
  decorators: [withQueryData([...offersOf(withPinned), [quoteKeys.condense(quote.id), highEndCondense]])],
  render: page(withPinned),
};

const lowEndItems = [
  item(31, "cpu", "cpu", "AMD Ryzen 5 8600G", "AMD", 179_500, { specs: ["AM5", "6 núcleos", "65 W"] }),
  item(32, "motherboard", "motherboard", "ASUS PRIME A620M-K", "ASUS", 69_990, { specs: ["AM5", "DDR5", "mATX"] }),
  item(33, "ram", "ram", "Patriot Signature Line 8GB DDR5 5600 CL46", "Patriot", 129_990, {
    quantity: 2,
    specs: ["DDR5", "5600 MT/s"],
  }),
  item(34, "psu", "psu", "XPG Pylon 550W 80 Plus Bronze", "XPG", 47_790, { specs: ["550 W", "Bronze"] }),
  item(35, "case", "case", "GameMax Storm Black", "GameMax", 26_900, { specs: ["Hasta ATX"] }),
  item(36, "storage", "ssd", "Kingston NV3 500GB M.2 2280 NVMe PCIe 4.0", "Kingston", 69_900, {
    specs: ["500 GB", "NVMe"],
  }),
];
const lowEndTotal = (pick: "priceCash" | "priceCard") =>
  lowEndItems.reduce((sum, i) => (i.offer ? sum + i.offer[pick] * i.quantity : sum), 0);

export const GamaBaja: Story = {
  name: "Gama baja sin tarjeta de video",
  parameters: { layout: "fullscreen" },
  decorators: [withQueryData(lowEndItems.flatMap((i) => offersOf({ ...quote, items: [i] })))],
  render: page({
    ...quote,
    id: "5JN27XNGZA",
    name: "PC de oficina y estudio",
    description: "Para clases, ofimática y videollamadas. Los gráficos integrados del Ryzen 5 8600G alcanzan.",
    itemCount: lowEndItems.length,
    items: lowEndItems,
    totals: { cash: lowEndTotal("priceCash"), card: lowEndTotal("priceCard") },
    compatibility: {
      status: "valid",
      estimatedWatts: 163,
      checks: [
        { rule: "socket", result: "ok", itemIds: [31, 32], message: "El procesador y la placa son AM5." },
        { rule: "memory_type", result: "ok", itemIds: [33, 32], message: "La RAM y la placa son DDR5." },
        { rule: "psu_wattage", result: "ok", itemIds: [34], message: "La fuente de 550 W cubre los 163 W estimados." },
      ],
    },
  }),
};

export const Vacia: Story = {
  name: "Cotización vacía del dueño",
  parameters: { layout: "fullscreen", session: sessions.user },
  render: page({
    ...quote,
    name: "Mi próximo PC",
    visibility: "private",
    itemCount: 0,
    likeCount: 0,
    items: [],
    totals: { cash: 0, card: 0 },
    compatibility: unchecked,
  }),
};

export const CompatibilidadDetalle: Story = {
  name: "Compatibilidad: detalle",
  render: () => (
    <div className="max-w-md">
      <CompatibilityList compatibility={compatibility} />
    </div>
  ),
};

export const Acciones: Story = {
  render: () => (
    <div className="h-48">
      <QuoteActions onExportPDF={noop} onExportExcel={noop} onCopyClipboard={noop} />
    </div>
  ),
};

export const CrearCotizacion: Story = {
  name: "Diálogo para crear cotización",
  render: () => <CreateQuoteDialog trigger={<Button>Nueva cotización</Button>} />,
};

export const CondensarTiendas: Story = {
  name: "Condensar tiendas: gama alta",
  decorators: [withQueryData([[quoteKeys.condense(quote.id), highEndCondense]])],
  render: () => <CondenseStoresDialog quote={quote} onApply={async () => {}} defaultOpen />,
};

export const CondensarTiendasGamaBaja: Story = {
  name: "Condensar tiendas: gama baja, sin una tienda con todo",
  decorators: [withQueryData([[quoteKeys.condense(quote.id), lowEndCondense]])],
  render: () => <CondenseStoresDialog quote={quote} onApply={async () => {}} defaultOpen />,
};

/*
 * Peor caso (/emil:break-ui): valores reales o el límite del esquema. Nombre 100 y descripción 1000 caracteres
 * (`UpdateQuoteRequest`), usuario de 24 (`USERNAME_PATTERN`), 99 unidades (`QuoteQuantitySchema`); los nombres de
 * producto y tienda no tienen límite y van como los publican las tiendas.
 */
const worstAuthor = {
  username: "aleksandra_wisniewska_k1",
  displayName: "Aleksandra Wiśniewska-Kowalczyk",
  avatarUrl: null,
};
const longStore = {
  slug: "pc-express-gamer-store",
  name: "PC Express Gamer Store Providencia y Las Condes",
  url: "https://pcexpress.cl",
  iconUrl: null,
};
const worstItems: QuoteItem[] = [
  item(
    41,
    "cpu",
    "cpu",
    "AMD Ryzen Threadripper PRO 7995WX 96-Core 192-Thread 5.1GHz sTR5 350W Processor (100-100000884WOF)",
    "AMD",
    12_489_990,
    {
      specs: ["sTR5", "96 núcleos", "350 W", "DDR5 RDIMM ECC"],
    },
  ),
  item(
    42,
    "motherboard",
    "motherboard",
    "ASUS Pro WS WRX90E-SAGE SE EEB Workstation Motherboard AMD WRX90 sTR5 DDR5 ECC RDIMM PCIe 5.0",
    "ASUS",
    1_899_990,
    {
      specs: ["sTR5", "DDR5", "EEB", "8 slots"],
    },
  ),
  item(43, "ram", "ram", "Kingston Fury Renegade Pro 32GB DDR5 6000 ECC Registered", "Kingston", 349_990, {
    quantity: 99,
    specs: ["DDR5", "6000 MT/s", "1 módulos"],
  }),
  item(
    44,
    "gpu",
    "gpu",
    "ASUS ROG Astral GeForce RTX 5090 32GB GDDR7 OC Edition White (PCIe 5.0, HDMI 2.1b, DisplayPort 2.1b)",
    "ASUS",
    3_249_990,
    {
      specs: ["32 GB", "600 W", "357,6 mm"],
    },
  ),
  ...[
    "MSI Gaming GeForce RTX 5090 32GB GDDR7 Suprim Liquid SOC",
    "Gigabyte AORUS GeForce RTX 5090 MASTER ICE 32G",
    "PNY GeForce RTX 5090 32GB ARGB Overclocked Triple Fan",
    "ZOTAC Gaming GeForce RTX 5090 Solid OC 32GB GDDR7",
    "Palit GeForce RTX 5090 GameRock OmniBlack 32GB",
    "INNO3D GeForce RTX 5090 iChill Frostbite 32GB",
  ].map((name, k) =>
    item(50 + k, "gpu", "gpu", name, "Varias", k % 2 ? null : 2_999_990 + k * 120_000, { isSelected: false }),
  ),
  item(45, "psu", "psu", "Seasonic PRIME TX-1600 Noctua Edition 1600W 80 PLUS Titanium ATX 3.1", "Seasonic", null, {
    specs: ["1600 W", "Titanium", "ATX 3.1", "Modular"],
  }),
  item(46, "case", "case", "PC", "Genérica", 1, {}),
  item(47, "storage", "ssd", "Samsung 9100 PRO 8TB PCIe 5.0 NVMe M.2 2280 con disipador", "Samsung", 1_549_990, {
    quantity: 4,
    specs: ["8 TB", "NVMe", "PCIe 5.0"],
  }),
  item(48, "storage", "hdd", 'Seagate Exos X24 24TB SATA 7200 RPM 512MB Cache 3.5"', "Seagate", 589_990, {
    specs: ["24 TB"],
  }),
].map((i) => (i.id === 44 && i.offer ? { ...i, offer: { ...i.offer, store: longStore } } : i));

const worstCompatibility: QuoteCompatibility = {
  status: "incompatible",
  estimatedWatts: 1_185,
  checks: [
    { rule: "socket", result: "ok", itemIds: [41, 42], message: "El procesador y la placa usan socket sTR5." },
    {
      rule: "memory_type",
      result: "incompatible",
      itemIds: [43, 42],
      message:
        "La placa tiene 8 slots y elegiste 99 módulos de RAM: sobran 91. Revisa la cantidad o agrega una segunda placa a otra cotización.",
    },
    {
      rule: "gpu_length",
      result: "warning",
      itemIds: [44, 46],
      message:
        "La tarjeta mide 357,6 mm y no sabemos cuánto admite el gabinete PC: mide el espacio antes de comprar, porque las RTX 5090 suelen pasar de 350 mm.",
    },
    {
      rule: "psu_wattage",
      result: "unknown",
      itemIds: [45],
      message: "La fuente no tiene stock: no sabemos si cubre los 1.185 W.",
    },
    {
      rule: "cooler_missing",
      result: "warning",
      itemIds: [41],
      message: "El procesador no trae cooler: agrega uno a la cotización.",
    },
    {
      rule: "board_case",
      result: "incompatible",
      itemIds: [42, 46],
      message: "La placa es EEB y el gabinete PC no la admite.",
    },
  ],
};
const worstTotal = (pick: "priceCash" | "priceCard") =>
  worstItems.reduce((sum, i) => (i.isSelected && i.offer ? sum + i.offer[pick] * i.quantity : sum), 0);

const worst: QuoteDetail = {
  ...quote,
  id: "W0RSTCASE1",
  author: worstAuthor,
  name: "Workstation de render 3D, IA local y simulación para el estudio de arquitectura (versión definitiva v12)",
  description:
    "Armado para el estudio: render en Blender y V-Ray, entrenamiento de modelos de IA en local y simulación de fluidos para concursos. Priorizo estabilidad sobre precio, así que todo es ECC y con garantía en Chile. La fuente quedó sin stock en todas las tiendas, así que la cambio apenas vuelva a aparecer; mientras tanto el total no la cuenta. Las RTX 5090 alternativas están guardadas por si baja alguna de precio antes de fin de mes. Si alguien del equipo tiene dudas, comenten en el canal de compras antes del viernes; después de eso cierro la orden y no hay cambios. El gabinete todavía no está definido: puse uno genérico para que la cotización no quede incompleta, pero hay que reemplazarlo por uno que admita placas EEB y tarjetas de más de 360 mm, con buen flujo de aire porque el equipo va a estar encendido día y noche renderizando. También falta el monitor de referencia calibrado y los periféricos, que van en una cotización aparte. Ojo con la RAM: puse noventa y nueve módulos para probar.",
  likeCount: 12_480,
  items: worstItems,
  itemCount: worstItems.filter((i) => i.isSelected).length,
  totals: { cash: worstTotal("priceCash"), card: worstTotal("priceCard") },
  compatibility: worstCompatibility,
};

/** 30 tiendas para la tarjeta de video: la lista del panel tiene que desplazarse sin empujar lo de abajo. */
const manyOffers: [readonly unknown[], unknown][] = [
  [
    ["product-offers", "producto-44"],
    Array.from({ length: 30 }, (_, k) => ({
      id: 4400 + k,
      store:
        k === 0
          ? longStore
          : { ...STORES[k % STORES.length], slug: `tienda-${k}`, name: `${STORES[k % STORES.length].name} ${k}` },
      url: `https://tienda-${k}.cl/p/44`,
      title: "RTX 5090",
      priceCash: 3_249_990 + k * 37_000,
      priceCard: Math.round((3_249_990 + k * 37_000) * 1.05),
      inStock: k % 7 !== 6,
      stockQuantity: null,
      lastSeenAt: worst.updatedAt,
    })),
  ],
];

const allOut: QuoteDetail = {
  ...worst,
  items: worstItems.map((i) => ({ ...i, offer: null })),
  totals: { cash: 0, card: 0 },
};

const one: QuoteDetail = {
  ...quote,
  author: worstAuthor,
  name: "PC",
  description: null,
  likeCount: 1,
  items: [quote.items[0]],
  itemCount: 1,
  totals: { cash: quote.items[0].offer?.priceCash ?? 0, card: quote.items[0].offer?.priceCard ?? 0 },
  compatibility: unchecked,
};

const empty: QuoteDetail = { ...one, name: "Mi próximo PC", items: [], itemCount: 0, totals: { cash: 0, card: 0 } };

const DATASETS = { demo: withPinned, worst, out: allOut, one, empty } as const;
const LABELS: Record<keyof typeof DATASETS, string> = {
  demo: "Demo",
  worst: "Peor caso",
  out: "Sin stock",
  one: "Uno",
  empty: "Vacía",
};

/** Cambia el conjunto de datos en la frontera (el loader), no en el componente; `?data=` lo conserva al recargar. */
function DataToggle() {
  const initial = new URLSearchParams(window.location.search).get("data") as keyof typeof DATASETS | null;
  const [data, setData] = useState<keyof typeof DATASETS>(initial && initial in DATASETS ? initial : "worst");
  const choose = (next: keyof typeof DATASETS) => {
    setData(next);
    const url = new URL(window.location.href);
    url.searchParams.set("data", next);
    window.history.replaceState(window.history.state, "", url);
  };
  const detail = { ...DATASETS[data], author: data === "demo" ? DATASETS[data].author : worstAuthor };
  return (
    <>
      <QuoteRoute key={data} {...({ loaderData: { quote: detail } } as unknown as Parameters<typeof QuoteRoute>[0])} />
      <nav
        aria-label="Datos de prueba"
        className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-full bg-neutral-200 p-1 font-sans text-[13px] text-neutral-600"
      >
        {(Object.keys(DATASETS) as (keyof typeof DATASETS)[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => choose(key)}
            className={
              data === key ? "rounded-full bg-white px-3 py-1 text-neutral-900 shadow-sm" : "cursor-pointer px-3 py-1"
            }
          >
            {LABELS[key]}
          </button>
        ))}
      </nav>
    </>
  );
}

export const PeorCaso: Story = {
  name: "Peor caso (selector de datos)",
  parameters: {
    layout: "fullscreen",
    session: { ...sessions.user, user: { ...sessions.user.user, username: worstAuthor.username } },
  },
  decorators: [
    withQueryData([
      ...offersOf(withPinned),
      ...offersOf(worst).filter(([key]) => key[1] !== "producto-44"),
      ...manyOffers,
      [quoteKeys.condense(quote.id), highEndCondense],
      [quoteKeys.condense(worst.id), highEndCondense],
    ]),
  ],
  render: () => <DataToggle />,
};
