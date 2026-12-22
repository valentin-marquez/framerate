import { describe, expect, test } from "bun:test";
import { silentLogger } from "@framerate/kit";
import type { RawOffer } from "../domain/normalize";
// Dos fichas reales de CTMAN (21-12-2026), recortadas a los campos que se leen.
import fixture from "./__fixtures__/ctman.json";
import type { CrawlContext } from "./adapter";
import { createCtmanAdapter, toRawOffer } from "./ctman";
import { HttpError } from "./http";

const BASE = "https://www.ctman.cl";
const { x3d, i3 } = fixture;
const list = (page: number, products: { slug: string; price: number }[]) =>
  [`${BASE}/products.json?types=procesadores&page=${page}`, { total_pages: 2, products }] as const;
const responses: Record<string, unknown> = Object.fromEntries([
  list(1, [x3d, { slug: "solo-cotizacion", price: 0 }]),
  list(2, [i3, { slug: "retirado", price: 1000 }]),
  [`${x3d.url}.json`, x3d],
  [`${i3.url}.json`, i3],
]);

function fakeContext(known?: RawOffer) {
  const urls: string[] = [];
  const ctx: CrawlContext = {
    log: silentLogger,
    snapshot: async () => {},
    known: async (url) => (known?.url === url ? known : undefined),
    http: {
      async get(url) {
        urls.push(url);
        if (!(url in responses)) throw new HttpError(url, 404);
        return { status: 200, headers: new Headers(), text: JSON.stringify(responses[url]) };
      },
      post: async (url) => {
        throw new HttpError(url, 405);
      },
    },
  };
  return { ctx, urls };
}

const adapter = createCtmanAdapter({ baseUrl: BASE, categories: { cpu: ["procesadores"] }, now: () => 0 });

describe("adaptador CTMAN", () => {
  test("pagina, no pide la ficha de lo que es sólo cotización y salta la retirada", async () => {
    const { ctx, urls } = fakeContext();
    const offers = await Array.fromAsync(adapter.crawlCategory("cpu", ctx));
    expect(offers.map((o) => o.externalId)).toEqual([String(x3d.id), String(i3.id)]);
    expect(urls).not.toContain(`${BASE}/products/solo-cotizacion.json`);
  });

  test("MPN y EAN de los atributos, unidades y tarjeta +6 %", () => {
    expect(toRawOffer(JSON.stringify(x3d), "cpu")).toMatchObject({
      url: x3d.url,
      priceCash: 314_520,
      priceCard: 333_391,
      inStock: true,
      stockQuantity: 23,
      brand: "AMD",
      mpn: "100-100001721WOF",
      gtin: "730143317160",
    });
    // $825.860 se muestra a $875.412 en la ficha: redondea, no trunca.
    expect(toRawOffer(JSON.stringify({ ...x3d, price: 825_860 }), "cpu").priceCard).toBe(875_412);
    const soldOut = { ...x3d, variants: [{ available: false, online_stock: 0 }] };
    expect(toRawOffer(JSON.stringify(soldOut), "cpu")).toMatchObject({ inStock: false, stockQuantity: 0 });
  });

  test("con el mismo precio reusa la oferta guardada, salvo en su turno de repaso", async () => {
    const known = toRawOffer(JSON.stringify(x3d), "cpu");
    const asked: boolean[] = [];
    for (let slot = 0; slot < 4; slot++) {
      const { ctx, urls } = fakeContext(known);
      const at = createCtmanAdapter({
        baseUrl: BASE,
        categories: { cpu: ["procesadores"] },
        now: () => slot * 6 * 3_600_000,
      });
      const offers = await Array.fromAsync(at.crawlCategory("cpu", ctx));
      expect(offers[0]).toEqual(known);
      asked.push(urls.includes(`${x3d.url}.json`));
    }
    expect(asked.filter(Boolean)).toHaveLength(1);
  });

  test("el refresco lee el JSON de la ficha conocida", async () => {
    const { ctx, urls } = fakeContext();
    const refs = [{ externalId: String(i3.id), url: i3.url, category: "cpu" as const }];
    const offers = await Array.fromAsync(adapter.refreshOffers?.(refs, ctx) ?? []);
    expect(urls).toEqual([`${i3.url}.json`]);
    expect(offers).toEqual([toRawOffer(JSON.stringify(i3), "cpu")]);
  });
});
