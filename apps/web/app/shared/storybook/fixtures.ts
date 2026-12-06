import {
  CATEGORY_LABELS,
  CATEGORY_SLUGS,
  type CategoryItem,
  type Facet,
  type Freshness,
  type Me,
  nextCrawlAt,
  type ProductSummary,
  type PublicQuote,
} from "@framerate/contracts";
import type { CatalogData } from "~/features/catalog/load-catalog";
import type { Profile } from "~/features/profile/services/profiles";
import type { ClaimableStore } from "~/features/stores/services/stores";

/** Datos de ejemplo para Storybook, con la forma real de la API. */

const gpu = (
  id: number,
  name: string,
  brand: string,
  image: string,
  chipset: string,
  vram: number,
  price: number,
): ProductSummary => ({
  id,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  specs: [],
  name,
  brand,
  category: "gpu",
  imageUrl: `https://tectec.cl/wp-content/uploads/${image}`,
  attributes: { chipset, vram },
  bestPrice: price,
  bestCardPrice: price,
  offerCount: 1,
  mpn: null,
  referencePrice: null,
});

export const products = [
  gpu(
    8,
    "Nvidia RTX 3050 MSI Ventus 2X 6GB GDDR6",
    "MSI",
    "2022/03/RTX-3050-MSI-Ventus-2X-6gb_1.jpg",
    "rtx 3050",
    6,
    279_990,
  ),
  gpu(
    1,
    "Nvidia RTX 5050 8GB VRAM Zotac Twin Edge OC",
    "Zotac",
    "2026/09/RTX-5050-Zotac_1.png",
    "rtx 5050",
    8,
    379_990,
  ),
  gpu(
    3,
    "Nvidia RTX 5060 8GB GDDR7 MSI Shadow 2X",
    "MSI",
    "2025/09/RTX-5070-MSI-Shadow-2x_1.png",
    "rtx 5060",
    8,
    449_990,
  ),
  gpu(4, "Nvidia RTX 5060 8GB GDDR6 Asus Dual OC", "ASUS", "2025/07/RTX-5060-Asus-Dual_1.png", "rtx 5060", 8, 459_990),
];

const [base0, base1, , base3] = products;

/** Un producto por cada caso que la tarjeta debe resolver. Parten de los reales y se les cambia lo mínimo. */
export const productStates = {
  tarjetaDistinta: { ...base3, bestCardPrice: 489_990, offerCount: 2 },
  sinStock: { ...base1, bestPrice: null, bestCardPrice: null },
  normal: base0,
  fuenteDePoder: {
    id: 90,
    slug: "corsair-rm850e",
    specs: [],
    name: "Fuente de poder Corsair RM850e 850W 80 Plus Gold Full Modular ATX 3.1",
    brand: "Corsair",
    category: "psu",
    imageUrl: null,
    attributes: { wattage: 850, efficiency: "gold" },
    bestPrice: 124_990,
    bestCardPrice: 129_990,
    offerCount: 4,
    mpn: null,
    referencePrice: null,
  },
  conBaja: { ...base3, referencePrice: 519_990, offerCount: 3 },
  nombreLargo: {
    ...base0,
    name: "Tarjeta de video Nvidia GeForce RTX 3050 MSI Ventus 2X OC Edition 6GB GDDR6 128-bit PCIe 4.0 con ventilación doble",
  },
} satisfies Record<string, ProductSummary>;

export const cardCases: { label: string; product: ProductSummary; trending?: boolean }[] = [
  { label: "Precio tarjeta distinto", product: productStates.tarjetaDistinta, trending: true },
  { label: "Bajó de precio", product: productStates.conBaja },
  { label: "Sin stock", product: productStates.sinStock },
  { label: "Normal", product: productStates.normal },
  { label: "Fuente, sin imagen", product: productStates.fuenteDePoder },
  { label: "Nombre largo", product: productStates.nombreLargo },
];

/**
 * Peor caso realista para la tarjeta, sacado de los extremos del catálogo en producción (diciembre de 2026): el nombre
 * más largo (108 caracteres, sin marca, como 659 productos), la marca más larga, una tarjeta de video de estación de
 * trabajo con baja de siete cifras, una sola tienda y RAM con tres specs. Repartidos, no todos en la primera tarjeta.
 */
export const worstCardCases: { label: string; product: ProductSummary; trending?: boolean }[] = [
  {
    label: "Nombre de 108 caracteres, sin marca ni foto",
    product: {
      ...productStates.fuenteDePoder,
      id: 901,
      slug: "nexxt-gabinete-pared",
      category: "case",
      brand: null,
      attributes: {},
      name: "NEXXT SOLUTIONS - Gabinete de Pared Fijo Nexxt Solutions NEC-FXU66B 4U, para Redes y Servidores (NEC-F4U66B)",
      bestPrice: 189_990,
      bestCardPrice: 199_990,
      offerCount: 1,
    },
  },
  {
    label: "Marca larga y baja de siete cifras",
    product: {
      ...base0,
      id: 902,
      slug: "rtx-pro-6000",
      brand: "Western Digital",
      name: "Nvidia RTX PRO 6000 Blackwell 96GB GDDR7 Workstation Edition",
      attributes: { chipset: "rtx pro 6000", vram: 96 },
      bestPrice: 12_499_990,
      bestCardPrice: 13_124_990,
      referencePrice: 13_999_990,
      offerCount: 36,
    },
  },
  {
    label: "RAM con tres specs y código del fabricante",
    product: {
      ...base0,
      id: 903,
      slug: "xpg-lancer-blade",
      category: "ram",
      brand: "ADATA",
      imageUrl: null,
      name: "DIMM 16 GB - DDR5 6000 MT/s - XPG Lancer Blade White - Intel XMP/AMD EXPO (AX5U6000C4816G- SLABWH)",
      attributes: { capacity: 16, type: "ddr5", speed: 6000 },
      bestPrice: 64_990,
      bestCardPrice: 64_990,
      referencePrice: null,
      offerCount: 12,
    },
  },
  {
    label: "Sin stock, marca larga, tendencia",
    trending: true,
    product: {
      ...base1,
      id: 904,
      slug: "fractal-sin-stock",
      brand: "Iceberg Thermal",
      bestPrice: null,
      bestCardPrice: null,
    },
  },
];

const category = (id: CategoryItem["id"], productCount: number): CategoryItem => ({
  id,
  slug: CATEGORY_SLUGS[id],
  label: CATEGORY_LABELS[id],
  productCount,
});

export const categories: CategoryItem[] = [
  category("gpu", 8),
  category("cpu", 0),
  category("motherboard", 0),
  category("ram", 0),
  category("psu", 0),
  category("ssd", 0),
];

export const stores: ClaimableStore[] = [
  { id: "tectec", slug: "tectec", name: "TecTec", icon_url: null, domain: "tectec.cl", is_claimed: false },
  { id: "dust2", slug: "dust2", name: "Dust2", icon_url: null, domain: "dust2.cl", is_claimed: true },
];

/** Las 24 tiendas con más ofertas (16-10-2026), con su icono del CDN: el mosaico de la home las ordena por catálogo. */
export const homeStores: ClaimableStore[] = (
  [
    ["infor-ingen", "Infor-Ingen", "f7e9e6904f", 1243],
    ["dust2", "Dust2", "403e0995ba", 1012],
    ["tekmachine", "Tekmachine", "1c0a913bd6", 811],
    ["myshop", "MyShop", "91cb99befc", 670],
    ["centrale", "Centrale", "10ad97b4d4", 548],
    ["pc-express", "PC Express", "8678d370ce", 497],
    ["notebookstore", "Notebook Store", "a8b6372dbf", 418],
    ["winpy", "Winpy", "2382160df8", 407],
    ["todoclick", "Todoclick", "ed77422ae4", 395],
    ["tecnomas", "Tecnomas", "08e88b949e", 391],
    ["pcfactory", "PC Factory", "92bb7fcd38", 309],
    ["alltec", "AllTec", "520695174c", 305],
    ["sandos", "Sandos", "88f1a78f7d", 239],
    ["wei", "Wei", "b2f05faa42", 192],
    ["eylstore", "Eylstore", "c72e7413d2", 184],
    ["progaming", "Progaming", "de453ea2c9", 171],
    ["mybox", "MyBox", "a7a37e8dc0", 157],
    ["spdigital", "SP Digital", "993b24d51e", 155],
    ["notebooksya", "Notebooksya", "6c8ab15ffb", 150],
    ["cclink", "CCLink", "763945e347", 125],
    ["etchile", "ETChile", "923e7f6b22", 121],
    ["sipo", "SIPO Online", "f79270f308", 118],
    ["playfactory", "Play Factory", "b227821dda", 107],
    ["nuevatec", "Nuevatec", "f3ef837699", 103],
  ] as const
).map(([slug, name, hash, offer_count]) => ({
  id: slug,
  slug,
  name,
  icon_url: `https://cdn.framerate.cl/stores/${slug}/icon-${hash}.webp`,
  domain: null,
  is_claimed: false,
  offer_count,
}));

/** Ocho productos con id distinto, para filas y grillas que usan el id como clave. */
export const rowProducts = [...products, ...products.map((p) => ({ ...p, id: p.id + 100, slug: `${p.slug}-b` }))];

const me = (role: Me["role"]): Me => ({
  id: "u1",
  email: "ana@framerate.cl",
  username: "ana",
  displayName: "Ana",
  avatarUrl: null,
  bio: null,
  lang: "es",
  theme: "system",
  role,
  createdAt: "2026-01-01T00:00:00.000Z",
  ban: null,
});

const profile: Profile = {
  id: "u1",
  username: "ana",
  full_name: "Ana",
  avatar_url: null,
  bio: null,
  lang: "es",
  created_at: "",
  updated_at: "",
};

/** Para `parameters.session` (ver `.storybook/preview.tsx`). */
export const sessions = {
  user: { user: me("user"), profile },
  support: { user: me("support"), profile },
  admin: { user: me("admin"), profile },
};

export const brands = [
  { name: "MSI", slug: "msi", count: 4 },
  { name: "ASUS", slug: "asus", count: 2 },
  { name: "Zotac", slug: "zotac", count: 2 },
];

/** Facetas de tarjetas de video, con la forma de `GET /v1/categories/:slug/facets`. */
export const gpuFacets: Facet[] = [
  {
    key: "vram",
    label: "Memoria mínima",
    threshold: "min",
    // Acumulado: cada valor cuenta los productos con ese valor o más.
    values: [
      { value: "6", label: "6 GB o más", count: 11 },
      { value: "8", label: "8 GB o más", count: 10 },
      { value: "12", label: "12 GB o más", count: 5 },
      { value: "16", label: "16 GB o más", count: 3 },
    ],
    unknownCount: 12,
  },
  {
    key: "chipset",
    label: "Modelo",
    values: [
      { value: "rtx 3050", label: "RTX 3050", count: 1 },
      { value: "rtx 5050", label: "RTX 5050", count: 1 },
      { value: "rtx 5060", label: "RTX 5060", count: 2 },
    ],
    unknownCount: 0,
  },
];

/** Resultado filtrado por especificación: dos cumplen y el resto no tiene el dato. */
export const specMatchProducts: ProductSummary[] = rowProducts
  .slice(0, 5)
  .map((p, i) => ({ ...p, specMatch: i < 2 ? "match" : "unknown" }));

/** Bajas de precio para la fila de la home. */
export const dropProducts: ProductSummary[] = rowProducts.map((p, i) => ({
  ...p,
  referencePrice: Math.round((p.bestPrice ?? 0) * (1.25 - i * 0.03)),
}));

/** Frescura relativa a ahora: actualizadas hace 23 min. */
export const freshness: Freshness = {
  updatedAt: new Date(Date.now() - 23 * 60_000).toISOString(),
  nextUpdateAt: nextCrawlAt(new Date()).toISOString(),
};

/** Datos del loader de `/categoria/tarjetas-de-video`, para historias de la vista y del panel de filtros. */
export const catalogData = (overrides: Partial<CatalogData> = {}): CatalogData =>
  ({
    products: rowProducts,
    meta: { page: 2, limit: 24, total: 180, totalPages: 8 },
    brands,
    priceRange: { min: 279_990, max: 939_990 },
    facets: gpuFacets,
    trendingIds: [rowProducts[0].id],
    rateLimited: false,
    category: "tarjetas-de-video",
    search: null,
    brand: [],
    spec: [],
    defaultSort: "price_asc",
    ...overrides,
  }) as CatalogData;

const quoteOf = (
  id: string,
  name: string,
  username: string,
  displayName: string,
  itemCount: number,
  totalCash: number,
  likeCount: number,
  images: string[],
  highlights: PublicQuote["highlights"],
  ramGb: number | null,
  storageGb: number | null,
  description: string | null = null,
): PublicQuote => ({
  id,
  name,
  description,
  visibility: "public",
  itemCount,
  likeCount,
  author: { username, displayName, avatarUrl: null },
  createdAt: "2026-10-01T12:00:00.000Z",
  updatedAt: "2026-10-12T12:00:00.000Z",
  totalCash,
  images,
  highlights,
  ramGb,
  storageGb,
  likedByMe: false,
});

const [img0, img1, img2, img3] = products.flatMap((p) => (p.imageUrl ? [p.imageUrl] : []));

/** Cotizaciones públicas del inicio, de más a menos "me gusta". */
export const publicQuotes: PublicQuote[] = [
  quoteOf(
    "K7M2P9X4RT",
    "Gamer 1440p sin dramas",
    "ana",
    "Ana Rojas",
    9,
    1_049_990,
    148,
    [img0, img1, img2, img3],
    [
      { category: "cpu", name: "AMD Ryzen 5 9600X" },
      { category: "gpu", name: "ASUS PRIME GeForce RTX 5060 Ti 16GB GDDR7 OC" },
      { category: "motherboard", name: "MSI PRO B650M-P WiFi" },
      { category: "case", name: "Antec C5 ARGB" },
    ],
    32,
    2000,
    "Ryzen 5 y RTX 5060 Ti para jugar fluido a 1440p sin pasarse del presupuesto.",
  ),
  quoteOf(
    "H3N8V2Q6WZ",
    "Streaming silencioso",
    "ignacio",
    "Ignacio",
    7,
    889_990,
    96,
    [img1, img2, img3, img0],
    [
      { category: "cpu", name: "Intel Core i5 14400" },
      { category: "gpu", name: "Zotac Gaming GeForce RTX 5060 Twin Edge OC 8GB GDDR7" },
    ],
    32,
    1000,
  ),
  // Sin tarjeta de video: el segundo componente nombrado es la placa madre.
  quoteOf(
    "T9C4X7M2KD",
    "Oficina y edición liviana",
    "pedro_m",
    "Pedro Muñoz",
    8,
    639_990,
    61,
    [img2, img3],
    [
      { category: "cpu", name: "AMD Ryzen 5 8600G" },
      { category: "motherboard", name: "MSI PRO A620M-E" },
    ],
    16,
    500,
  ),
  quoteOf(
    "R2W5J8N3PF",
    "Mini ITX para el living",
    "vale",
    "Vale",
    8,
    1_279_990,
    40,
    [img3, img0, img1, img2],
    [
      { category: "cpu", name: "AMD Ryzen 7 9800X3D" },
      { category: "gpu", name: "MSI GeForce RTX 5070 Ti 16G SHADOW 3X OC" },
    ],
    64,
    3500,
  ),
  quoteOf(
    "F6Z3D9K4SB",
    "Primera PC económica",
    "cami",
    "Camila Soto",
    6,
    489_990,
    23,
    [img0],
    [
      { category: "cpu", name: "AMD Ryzen 5 5500" },
      { category: "gpu", name: "MSI GeForce RTX 3050 6GB VENTUS 2X OC" },
    ],
    16,
    500,
  ),
];
