import type { Category } from "@framerate/contracts";
import { textLines } from "@framerate/kit";
import { normalizeGtin } from "@framerate/matching";
import { z } from "zod";
import type { RawOffer } from "../domain/normalize";
import type { CrawlContext, StoreAdapter } from "./adapter";
import { refreshByListing } from "./html";

/**
 * Sandos en su tienda propia de Next.js (desde el 25-11-2026, #240). El listado `/c/<categoría>?sub=…&tipo=…&page=N`
 * (36 por página) no trae precios en el HTML ni en su JSON-LD, pero el payload RSC de Next (`self.__next_f.push`) lleva
 * el objeto `listing` completo: precio transferencia (`price`), precio tarjeta (`cardPrice`; la ficha dice "Precio
 * transferencia" y "Con tarjeta (WebPay)", verificado el 29-11-2026), stock, `partNumber` (MPN) y a veces `gtin`.
 * `compareAt` es el precio "antes" tachado: no se usa. Sólo lista productos con stock.
 */

export interface SandosConfig {
  baseUrl: string;
  /** Categoría Framerate → ruta del listado bajo `/c/` con sus filtros ("componentes-pc?sub=procesadores"). */
  categories: Partial<Record<Category, readonly string[]>>;
}

const ItemSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  brand: z.string().nullish(),
  price: z.number(),
  cardPrice: z.number().nullish(),
  stock: z.number(),
  sku: z.string().nullish(),
  partNumber: z.string().nullish(),
  gtin: z.string().nullish(),
  images: z.array(z.string()).default([]),
  description: z.string().nullish(),
  specs: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
});
type SandosItem = z.infer<typeof ItemSchema>;

const ListingSchema = z.object({ items: z.array(z.unknown()), pageCount: z.number() });

const MAX_PAGES = 30;

export function createSandosAdapter(config: SandosConfig): StoreAdapter {
  async function* list(category: Category, ctx: CrawlContext): AsyncIterable<RawOffer> {
    for (const path of config.categories[category] ?? []) {
      for (let page = 1; page <= MAX_PAGES; page++) {
        const url = new URL(`/c/${path}`, config.baseUrl);
        url.searchParams.set("page", String(page));
        const res = await ctx.http.get(url.href, { accept: "text/html" });
        await ctx.snapshot(`${path.replace(/[?&=]/g, "_")}/page-${page}.html`, res.text);
        const { items, pageCount } = parseListing(res.text);
        ctx.log.info("sandos.page", { path, page, items: items.length, pageCount });
        for (const raw of items) {
          const item = ItemSchema.safeParse(raw.item);
          // Un item mal formado no tumba la página: `normalize` lo manda a cuarentena con su motivo.
          yield item.success
            ? toRawOffer({ ...item.data, description: raw.description }, category, config.baseUrl)
            : (raw.item as RawOffer);
        }
        if (page >= pageCount) break;
      }
    }
  }

  return {
    categories: config.categories,
    crawlCategory: list,
    refreshOffers: (refs, ctx) => refreshByListing(refs, (category) => list(category, ctx)),
  };
}

/**
 * Filas del stream RSC: `<id hex>:<JSON>\n`, o `<id hex>:T<largo hex>,<texto>` sin separador, con el largo en bytes
 * UTF-8. Los textos largos (las descripciones) vienen así y el JSON los referencia como "$<id>".
 */
function rscRows(html: string): Map<string, string> {
  const flight = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)]
    .map((m) => JSON.parse(m[1] as string) as string)
    .join("");
  const bytes = new TextEncoder().encode(flight);
  const decoder = new TextDecoder();
  const rows = new Map<string, string>();
  let i = 0;
  while (i < bytes.length) {
    const colon = bytes.indexOf(0x3a, i);
    if (colon < 0) break;
    const id = decoder.decode(bytes.subarray(i, colon));
    if (bytes[colon + 1] === 0x54 /* T */) {
      const comma = bytes.indexOf(0x2c, colon);
      const length = Number.parseInt(decoder.decode(bytes.subarray(colon + 2, comma)), 16);
      // Un largo roto no puede dejar `i` quieto o retrocediendo: el bucle no terminaría.
      if (comma < 0 || !(length >= 0)) break;
      const end = Math.min(comma + 1 + length, bytes.length);
      rows.set(id, decoder.decode(bytes.subarray(comma + 1, end)));
      i = end;
    } else {
      const newline = bytes.indexOf(0x0a, colon);
      const end = newline < 0 ? bytes.length : newline;
      rows.set(id, decoder.decode(bytes.subarray(colon + 1, end)));
      i = end + 1;
    }
  }
  return rows;
}

/** Items del listado con su descripción ya resuelta. Sin `listing` la página cambió de forma: mejor fallar que vaciar la categoría. */
export function parseListing(html: string): {
  items: { item: unknown; description: string | null }[];
  pageCount: number;
} {
  const rows = rscRows(html);
  for (const row of rows.values()) {
    if (!row.includes('"listing":{')) continue;
    // La fila es un árbol de componentes y `listing` cae a distinta profundidad según la página.
    let found: unknown;
    JSON.parse(row, (key, value) => {
      if (key === "listing") found = value;
      return value;
    });
    const listing = ListingSchema.parse(found);
    const resolve = (value: unknown): string | null => {
      if (typeof value !== "string" || !value) return null;
      if (value.startsWith("$$")) return value.slice(1);
      return /^\$[0-9a-f]+$/.test(value) ? (rows.get(value.slice(1)) ?? null) : value;
    };
    return {
      pageCount: listing.pageCount,
      items: listing.items.map((item) => ({
        item,
        description: resolve((item as { description?: unknown }).description),
      })),
    };
  }
  throw new Error("Sandos: la página no trae el listado en el payload RSC");
}

export function toRawOffer(item: SandosItem, category: Category, baseUrl: string): RawOffer {
  const partNumber = item.partNumber?.trim() ?? "";
  const partIsGtin = Boolean(normalizeGtin(partNumber));
  const gtin = item.gtin && normalizeGtin(item.gtin) ? item.gtin : partIsGtin ? partNumber : null;
  const inStock = item.stock > 0;
  const specs = item.specs.map((s) => `${s.label}: ${s.value}`).join("\n");
  return {
    externalId: item.id,
    url: `${baseUrl}/p/${item.slug}`,
    title: item.name,
    category,
    priceCash: item.price,
    priceCard: item.cardPrice && item.cardPrice > item.price ? item.cardPrice : null,
    inStock,
    // Muchos de entrega diferida (stock del distribuidor) marcan 20 justo: es un tope, no la cantidad.
    stockQuantity: !inStock ? 0 : item.stock < 20 ? item.stock : null,
    brand: item.brand?.trim() || null,
    // El SKU es el código interno de Sandos; en kits el número de parte junta varios códigos ("13024+43262").
    mpn: partNumber && !partIsGtin && partNumber !== item.sku && !partNumber.includes("+") ? partNumber : null,
    gtin,
    imageUrls: item.images.filter((src) => src.startsWith("http")),
    sourceText: [textLines(item.description ?? ""), specs].filter(Boolean).join("\n\n") || null,
  };
}
