import { z } from "zod";
import { CategorySchema } from "./categories";
import { CATEGORY_LABELS, CATEGORY_SLUGS, type Category } from "./category-list";
import { facetOptionLabel, facetsFor, SPEC_FILTER_PATTERN } from "./facet-definitions";
import { MmRangeParamSchema } from "./mouse-fit";
import { MAX_PRICE_ALERT_TARGET } from "./price-alerts";

/** Alertas de búsqueda activas por cuenta, aparte de las de producto: cada una cuesta una consulta al catálogo por hora. */
export const MAX_ACTIVE_FILTER_ALERTS = 5;

const MAX_FILTERS_LENGTH = 500;

/**
 * Los filtros de una búsqueda de categoría como query string canónico (claves y valores ordenados), con los nombres
 * de la API (`brand`, `spec`, `minPrice`, `fit_length`, `fit_width`): es lo que se guarda y lo que se le vuelve a pasar a
 * `/v1/products`. Acepta también `min_price`, el nombre de la URL de la web. El precio máximo, el orden y la página no
 * son parte de la búsqueda. `null` si algún filtro no es válido para la categoría.
 */
export function canonicalFilters(category: Category, params: URLSearchParams): string | null {
  const keys = new Set(facetsFor(category).map((f) => f.key));
  const out: [string, string][] = [];
  for (const brand of new Set(params.getAll("brand"))) {
    if (!brand || brand.length > 64) return null;
    out.push(["brand", brand]);
  }
  for (const spec of new Set(params.getAll("spec"))) {
    if (!SPEC_FILTER_PATTERN.test(spec) || !keys.has(spec.slice(0, spec.indexOf(":")))) return null;
    out.push(["spec", spec]);
  }
  const min = params.get("minPrice") ?? params.get("min_price");
  if (min) {
    const value = Number(min);
    if (!Number.isSafeInteger(value) || value < 0) return null;
    if (value > 0) out.push(["minPrice", String(value)]);
  }
  for (const key of ["fit_length", "fit_width"]) {
    const range = params.get(key);
    if (!range) continue;
    if (category !== "mouse" || !MmRangeParamSchema.safeParse(range).success) return null;
    out.push([key, range]);
  }
  out.sort(([ak, av], [bk, bv]) => (ak === bk ? (av < bv ? -1 : av > bv ? 1 : 0) : ak < bk ? -1 : 1));
  const text = new URLSearchParams(out).toString();
  return text.length <= MAX_FILTERS_LENGTH ? text : null;
}

const clp = (n: number) => `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

// ponytail: la marca viene como slug y aquí no hay catálogo donde buscar su nombre; las siglas cortas van en mayúsculas.
const brandName = (slug: string) =>
  slug.length <= 3
    ? slug.toUpperCase()
    : slug.replace(/(^|-)([a-z])/g, (_, dash, c) => (dash ? " " : "") + c.toUpperCase());

/** La búsqueda en palabras: "Memoria RAM: DDR4, CL16 o menos, 1 módulo". Sin filtros, sólo la categoría. */
export function filterAlertLabel(category: Category, filters: string): string {
  const params = new URLSearchParams(filters);
  const parts: string[] = [];
  const brands = params.getAll("brand");
  if (brands.length) parts.push(brands.map(brandName).join(" o "));
  const specs = params.getAll("spec");
  for (const facet of facetsFor(category)) {
    const values = specs.filter((s) => s.startsWith(`${facet.key}:`)).map((s) => s.slice(facet.key.length + 1));
    if (values.length) parts.push(values.map((v) => facetOptionLabel(facet, v)).join(" o "));
  }
  const min = params.get("minPrice");
  if (min) parts.push(`desde ${clp(Number(min))}`);
  for (const [key, name] of [
    ["fit_length", "largo"],
    ["fit_width", "ancho"],
  ] as const) {
    const range = params.get(key);
    if (range) parts.push(`${name} ${range.replace("-", " a ")} mm`);
  }
  return parts.length ? `${CATEGORY_LABELS[category]}: ${parts.join(", ")}` : CATEGORY_LABELS[category];
}

/** Ruta de la web para esa búsqueda (la web llama `min_price` al precio mínimo). */
export function filterAlertPath(category: Category, filters: string): string {
  const query = filters.replace(/(^|&)minPrice=/, "$1min_price=");
  return `/categoria/${CATEGORY_SLUGS[category]}${query ? `?${query}` : ""}`;
}

export const FilterAlertRequestSchema = z.object({
  category: CategorySchema,
  /** Query string con los filtros; el servidor guarda su forma canónica. */
  filters: z.string().max(2000),
  targetPrice: z.number().int().positive().max(MAX_PRICE_ALERT_TARGET),
});
export type FilterAlertRequest = z.infer<typeof FilterAlertRequestSchema>;

export const FilterAlertSchema = z.object({
  id: z.number().int(),
  category: CategorySchema,
  filters: z.string(),
  targetPrice: z.number().int().positive(),
  createdAt: z.string(),
  /** El producto con stock más barato que hoy cumple la búsqueda con el dato conocido; null si no hay ninguno. */
  cheapest: z
    .object({ slug: z.string(), name: z.string(), imageUrl: z.url().nullable(), price: z.number().int().nonnegative() })
    .nullable(),
  /** Cuándo, a qué precio y por qué producto avisó; null mientras sigue activa (el producto, también si ya no existe). */
  notifiedAt: z.string().nullable(),
  notifiedPrice: z.number().int().nullable(),
  notifiedProduct: z.object({ slug: z.string(), name: z.string() }).nullable(),
});
export type FilterAlert = z.infer<typeof FilterAlertSchema>;

export const FilterAlertListSchema = z.object({ alerts: z.array(FilterAlertSchema) });
export type FilterAlertList = z.infer<typeof FilterAlertListSchema>;
