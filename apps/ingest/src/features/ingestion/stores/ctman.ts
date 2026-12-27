import type { Category } from "@framerate/contracts";
import { htmlLines } from "@framerate/kit";
import { z } from "zod";
import type { RawOffer } from "../domain/normalize";
import type { CrawlContext, StoreAdapter } from "./adapter";
import { fichaDue, getPage, refreshByPage } from "./html";

/**
 * CTMAN (plataforma Bolder, con JSON público). `/products.json?types=<tipo>&page=N` lista de a 24 con el precio de
 * transferencia, sin MPN ni stock; `/products/<slug>.json` trae el atributo `mpn`, a veces `ean`, y las unidades.
 * `price: 0` es "sólo cotización". La tarjeta sale en la ficha HTML: transferencia +6 %, redondeada.
 */

export interface CtmanConfig {
  baseUrl: string;
  /** Categoría Framerate → tipos de producto de la tienda ("tarjetas-de-video"). */
  categories: Partial<Record<Category, readonly string[]>>;
  /** Reloj para el repaso diario de fichas (tests). */
  now?: () => number;
}

const MAX_PAGES = 20;

const PageSchema = z.object({
  total_pages: z.number(),
  products: z.array(z.object({ slug: z.string().min(1), price: z.number() })),
});

const ProductSchema = z.object({
  id: z.number(),
  url: z.url(),
  name: z.string(),
  price: z.number(),
  blocked: z.boolean(),
  description: z.string().nullable(),
  vendor: z.object({ name: z.string() }).nullable(),
  images: z.array(z.object({ src: z.object({ large: z.url() }) })),
  variants: z.array(z.object({ available: z.boolean(), online_stock: z.number().nullable() })),
  attributes: z.array(z.object({ name: z.string(), slug: z.string(), value: z.unknown() })),
});

export function createCtmanAdapter(config: CtmanConfig): StoreAdapter {
  return {
    categories: config.categories,
    async *crawlCategory(category: Category, ctx: CrawlContext) {
      for (const type of config.categories[category] ?? []) {
        for (let page = 1; page <= MAX_PAGES; page++) {
          const res = await ctx.http.get(`${config.baseUrl}/products.json?types=${type}&page=${page}`);
          await ctx.snapshot(`${type}/page-${page}.json`, res.text);
          const { products, total_pages } = PageSchema.parse(JSON.parse(res.text));
          let reused = 0;
          for (const { slug, price } of products) {
            if (price <= 0) continue;
            const url = `${config.baseUrl}/products/${slug}`;
            const known = await ctx.known?.(url);
            if (known && known.priceCash === price && !fichaDue(slug, (config.now ?? Date.now)())) {
              reused++;
              yield { ...known, category };
              continue;
            }
            const json = await getPage(ctx, `${url}.json`);
            if (!json) continue;
            await ctx.snapshot(`product-${slug}.json`, json, "daily");
            yield toRawOffer(json, category);
          }
          ctx.log.info("ctman.page", { type, page, items: products.length, pages: total_pages, reused });
          if (products.length === 0 || page >= total_pages) break;
        }
      }
    },
    refreshOffers: (refs, ctx) =>
      refreshByPage(
        refs,
        ctx,
        (json, ref) => toRawOffer(json, ref.category),
        (ref) => getPage(ctx, `${ref.url}.json`),
      ),
  };
}

export function toRawOffer(json: string, category: Category): RawOffer {
  const product = ProductSchema.parse(JSON.parse(json));
  const attribute = (slug: string) => {
    const value = product.attributes.find((a) => a.slug === slug)?.value;
    return value ? String(value).trim() : null;
  };
  const units = product.variants.reduce((sum, v) => sum + (v.available ? (v.online_stock ?? 0) : 0), 0);
  const specs = product.attributes.map((a) => `${a.name}: ${String(a.value)}`).join("\n");

  return {
    externalId: String(product.id),
    url: product.url,
    title: product.name.trim(),
    category,
    priceCash: product.price,
    priceCard: Math.round((product.price * 106) / 100),
    inStock: !product.blocked && units > 0,
    stockQuantity: units,
    brand: product.vendor?.name.trim() || null,
    mpn: attribute("mpn"),
    gtin: attribute("ean"),
    imageUrls: product.images.map((i) => i.src.large),
    sourceText: [specs, htmlLines(product.description ?? "")].filter(Boolean).join("\n") || null,
  };
}
