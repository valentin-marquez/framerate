import type { Offer, PricePoint, ProductDetail } from "@framerate/contracts";

/**
 * Ficha real de producción (ASUS Dual RX 9060 XT 16GB, 2026-10-02) con la forma de la API v2. Las fechas se calculan
 * desde que carga la historia, así "visto hace" y el historial siempre se ven recientes.
 */

const MIN = 60_000;
const DAY = 86_400_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const offer = (
  id: number,
  slug: string,
  name: string,
  priceCash: number,
  priceCard: number,
  inStock: boolean,
  seenMinutesAgo: number,
  stockQuantity: number | null = null,
): Offer => ({
  id,
  store: { slug, name, url: `https://${slug}.cl`, iconUrl: null },
  url: `https://${slug}.cl/producto/asus-dual-radeon-rx-9060-xt-16gb`,
  title: `ASUS Dual Radeon RX 9060 XT 16GB GDDR6 (${name})`,
  priceCash,
  priceCard,
  inStock,
  stockQuantity,
  lastSeenAt: ago(seenMinutesAgo * MIN),
});

const offers: Offer[] = [
  offer(1, "nuevatec", "Nuevatec", 533_520, 561_600, true, 18),
  offer(2, "myshop", "MyShop", 533_900, 563_265, true, 14),
  offer(3, "pc-express", "PC Express", 533_900, 567_979, true, 10, 2),
  offer(4, "cclink", "CCLink", 648_980, 681_429, true, 17),
  offer(5, "notebookstore", "Notebook Store", 658_802, 681_990, true, 0),
  offer(6, "tecnomas", "Tecnomas", 670_990, 687_990, true, 5),
  offer(7, "pcfactory", "PC Factory", 679_990, 700_990, true, 16),
  // La más barata no tiene stock: la ficha no filtra, la muestra al final.
  offer(8, "dust2", "Dust2", 532_990, 570_299, false, 24, 0),
];

export const product: ProductDetail = {
  id: 826,
  slug: "asus-dual-radeon-rx-9060-xt-16gb",
  name: "ASUS Dual Radeon RX 9060 XT 16GB",
  brand: "ASUS",
  category: "gpu",
  imageUrl: "https://cdn.framerate.cl/products/244c6adc65a58454b56d868ed036ec8b.webp",
  bestPrice: 533_520,
  bestCardPrice: 561_600,
  referencePrice: 589_990,
  mpn: "DUAL-RX9060XT-16G",
  attributes: { chipset: "rx 9060 xt", vram: 16, line: "dual", oc: false, color: "black" },
  offerCount: offers.length,
  offers,
  specs: [
    { key: "memory_type", value: "GDDR6", knowledge: false },
    { key: "memory_bus_bit", value: 128, knowledge: false },
    { key: "core_boost_clock_mhz", value: 3290, knowledge: false },
    { key: "hdmi", value: 1, knowledge: false },
    { key: "displayport", value: 3, knowledge: false },
    { key: "tdp_w", value: 160, knowledge: true },
  ],
  // La familia (#101): las demás RX 9060 XT de 16 GB, de cualquier marca, como las lista la API (8 de 11).
  variants: [
    {
      slug: "gigabyte-rx-9060-xt-gaming-oc-16gb",
      name: "Gigabyte Radeon RX 9060 XT Gaming OC 16GB",
      imageUrl: null,
      bestPrice: 539_990,
    },
    {
      slug: "sapphire-pulse-rx-9060-xt-16gb",
      name: "Sapphire Pulse Radeon RX 9060 XT 16GB",
      imageUrl: null,
      bestPrice: 544_990,
    },
    {
      slug: "asus-dual-rx-9060-xt-oc-16gb-white",
      name: "ASUS Dual Radeon RX 9060 XT OC 16GB White",
      imageUrl: null,
      bestPrice: 549_990,
    },
    {
      slug: "powercolor-reaper-rx-9060-xt-16gb",
      name: "PowerColor Reaper Radeon RX 9060 XT 16GB",
      imageUrl: null,
      bestPrice: 559_990,
    },
    {
      slug: "xfx-swift-rx-9060-xt-16gb",
      name: "XFX Swift Radeon RX 9060 XT 16GB OC Triple Fan",
      imageUrl: null,
      bestPrice: 569_990,
    },
    {
      slug: "asrock-challenger-rx-9060-xt-16gb",
      name: "ASRock Radeon RX 9060 XT Challenger 16GB OC",
      imageUrl: null,
      bestPrice: 579_990,
    },
    {
      slug: "sapphire-nitro-rx-9060-xt-16gb",
      name: "Sapphire Nitro+ Radeon RX 9060 XT 16GB",
      imageUrl: null,
      bestPrice: 629_990,
    },
    {
      slug: "asus-tuf-rx-9060-xt-oc-16gb",
      name: "ASUS TUF Gaming Radeon RX 9060 XT OC 16GB",
      imageUrl: null,
      bestPrice: null,
    },
  ],
  variantsTotal: 11,
};

/** Un punto por día y tienda, con una ondulación fija (sin azar, para que la historia sea estable). */
const series = (o: Offer, base: number, drift: number, phase: number, outFromDay = 99): PricePoint[] =>
  Array.from({ length: 30 }, (_, i) => {
    const day = 29 - i;
    const priceCash = Math.round((base + drift * i + Math.sin(i / 3 + phase) * 9_000) / 1_000) * 1_000 - 10;
    return {
      listingId: o.id,
      store: o.store.slug,
      storeName: o.store.name,
      priceCash,
      priceCard: Math.round(priceCash * 1.05),
      inStock: i < outFromDay,
      observedAt: ago(day * DAY + 3 * 60 * MIN),
    };
  });

export const history: PricePoint[] = [
  ...series(offers[0], 559_990, -900, 0),
  ...series(offers[2], 549_990, -500, 1.5),
  ...series(offers[3], 659_990, -300, 3),
  ...series(offers[6], 689_990, -200, 2),
  ...series(offers[7], 545_990, -450, 4, 27),
];

const noStock = offers.map((o) => ({ ...o, inStock: false, stockQuantity: 0 }));

export type ProductCase = { product: ProductDetail; history: PricePoint[] };

/** Los casos que cada propuesta tiene que resolver. */
export const cases = {
  normal: { product, history },
  sinEspecificaciones: { product: { ...product, attributes: {}, mpn: null }, history },
  sinHistorial: { product, history: [] },
  unaTienda: {
    product: { ...product, offers: [offers[6]], offerCount: 1, bestPrice: 679_990, bestCardPrice: 700_990 },
    history: history.filter((p) => p.store === "pcfactory"),
  },
  sinStock: {
    product: { ...product, offers: noStock, bestPrice: null, bestCardPrice: null },
    history: history.map((p) => (Date.parse(p.observedAt) > Date.now() - 5 * DAY ? { ...p, inStock: false } : p)),
  },
  // Una Tray y una OEM más baratas que las normales (#253): van en la tabla con su aviso y el precio destacado sigue
  // siendo el de la normal más barata.
  conCondicion: {
    product: {
      ...product,
      offers: [
        { ...offer(9, "megabytes", "Megabytes", 419_990, 439_990, true, 12), condition: "tray" as const },
        { ...offer(10, "tecnocam", "Tecnocam", 489_990, 509_990, true, 30), condition: "oem" as const },
        ...offers.map((o) => ({ ...o, condition: "retail" as const })),
      ],
      offerCount: offers.length + 2,
      bestPriceCondition: "retail",
    },
    history,
  },
  // Sólo ofertas sin caja: el precio destacado es de una Tray, con su aviso y sin baja.
  soloSinCaja: {
    product: {
      ...product,
      offers: [{ ...offer(9, "megabytes", "Megabytes", 419_990, 439_990, true, 12), condition: "tray" as const }],
      offerCount: 1,
      bestPrice: 419_990,
      bestCardPrice: 439_990,
      bestPriceCondition: "tray",
      referencePrice: null,
    },
    history: [],
  },
  // Ninguna tienda lo publica: la URL se conserva para los buscadores, con su historial.
  retirado: {
    product: { ...product, offers: [], offerCount: 0, bestPrice: null, bestCardPrice: null },
    history,
  },
} satisfies Record<string, ProductCase>;
