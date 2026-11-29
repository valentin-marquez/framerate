import { describe, expect, test } from "bun:test";
import { silentLogger } from "@framerate/kit";
import { normalizeOffer, type RawOffer } from "../domain/normalize";
// Payload RSC real de /c/tarjetas-de-video (29-11-2026), recortado a cuatro productos de la página 1 y uno de la 2.
import fixture from "./__fixtures__/sandos.json";
import type { CrawlContext } from "./adapter";
import { HttpError } from "./http";
import { findStore } from "./registry";
import { createSandosAdapter, parseListing } from "./sandos";

const BASE = "https://sandos.cl";
const pages: Record<string, string> = {
  [`${BASE}/c/tarjetas-de-video?page=1`]: fixture.page1,
  [`${BASE}/c/tarjetas-de-video?page=2`]: fixture.page2,
};

function fakeContext() {
  const urls: string[] = [];
  const ctx: CrawlContext = {
    log: silentLogger,
    snapshot: async () => {},
    http: {
      async get(url) {
        urls.push(url);
        const text = pages[url];
        if (text === undefined) throw new HttpError(url, 404);
        return { status: 200, headers: new Headers(), text };
      },
      post: async (url) => {
        throw new HttpError(url, 405);
      },
    },
  };
  return { ctx, urls };
}

const collect = async (offers: AsyncIterable<RawOffer>) => {
  const all: RawOffer[] = [];
  for await (const offer of offers) all.push(offer);
  return all;
};

const adapter = createSandosAdapter({ baseUrl: BASE, categories: { gpu: ["tarjetas-de-video"] } });

describe("adaptador Sandos", () => {
  test("recorre las páginas que dice `pageCount` y lee precio, stock e identificadores del payload RSC", async () => {
    const { ctx, urls } = fakeContext();
    const offers = await collect(adapter.crawlCategory("gpu", ctx));
    expect(urls).toEqual(Object.keys(pages));
    expect(offers.map((o) => o.externalId)).toEqual(["27202", "26172", "33160", "16336", "36673"]);

    expect(offers[0]).toMatchObject({
      url: `${BASE}/p/asus-s-tvideo-prime-rx-9070xt-nvidia-rx-9070xt-gddr7-gaming-16gb-p27202`,
      title: "Tarjeta de Video ASUS Prime Radeon RX 9070 XT OC 16GB GDDR6",
      priceCash: 999_900,
      priceCard: 1_049_900,
      inStock: true,
      stockQuantity: null,
      brand: "Asus",
      mpn: "PRIME-RX9070XT-O16G",
      gtin: null,
    });
    expect(offers[0]?.imageUrls).toHaveLength(4);
    expect(offers[1]).toMatchObject({ stockQuantity: 14, mpn: "PRIME-RTX5070TI-O16G", gtin: "197105878044" });
    // La descripción larga viene en otra fila del stream ("$33").
    expect(offers[2]?.sourceText).toStartWith("La Gigabyte RTX 5070 Ti EAGLE OC SFF 16G ICE");
    expect(offers[2]?.sourceText).toContain("Número de parte: GV-N507TEAGLEOC ICE-16GD");
    // Un número de parte que es un UPC va como GTIN, no como MPN.
    expect(offers[3]).toMatchObject({ mpn: null, gtin: "824142348710" });

    for (const offer of offers) expect(normalizeOffer(offer, "gpu").ok).toBe(true);
  });

  test("una página sin el listado en el payload falla en vez de vaciar la categoría", () => {
    expect(() => parseListing("<html><body></body></html>")).toThrow();
  });

  test("Sandos está registrada con este adaptador y sin pausa", () => {
    const store = findStore("sandos");
    expect(store?.pausedReason).toBeUndefined();
    expect(store?.adapter.categories.gpu).toEqual(["tarjetas-de-video"]);
  });
});
