import { describe, expect, test } from "bun:test";
import { silentLogger } from "@framerate/kit";
import { normalizeOffer } from "../domain/normalize";
// Fixture sintético con la forma de la WC Store API v1. Reemplazar por
// respuestas reales guardadas (snapshots de R2) a medida que se verifican tiendas.
import products from "./__fixtures__/woocommerce-products.json";
import type { CrawlContext } from "./adapter";
import { createHttpClient, HttpError } from "./http";
import { createWooCommerceAdapter, toRawOffer } from "./woocommerce";

function fakeContext(pages: Record<string, { body: unknown; totalPages?: number }>) {
  const requested: string[] = [];
  const snapshots: string[] = [];
  const ctx: CrawlContext = {
    log: silentLogger,
    snapshot: async (name) => {
      snapshots.push(name);
    },
    http: {
      async get(url) {
        requested.push(url);
        const page = pages[url];
        if (!page) throw new HttpError(url, 404);
        return {
          status: 200,
          headers: new Headers({ "x-wp-totalpages": String(page.totalPages ?? 1) }),
          text: JSON.stringify(page.body),
        };
      },
      post: async (url) => {
        throw new HttpError(url, 405);
      },
    },
  };
  return { ctx, requested, snapshots };
}

const api = (slug: string, page: number) =>
  `https://tienda.example/wp-json/wc/store/v1/products?category=${slug}&${STOCK}per_page=2&page=${page}`;
const STOCK = "stock_status[]=instock&stock_status[]=outofstock&stock_status[]=onbackorder&";

describe("adaptador WooCommerce", () => {
  const adapter = createWooCommerceAdapter({
    baseUrl: "https://tienda.example",
    sku: "mpn",
    perPage: 2,
    categories: { gpu: ["tarjetas-de-video"] },
  });

  test("pagina hasta agotar, guarda snapshots y mapea campos", async () => {
    const { ctx, requested, snapshots } = fakeContext({
      [api("tarjetas-de-video", 1)]: { body: products.slice(0, 2), totalPages: 2 },
      [api("tarjetas-de-video", 2)]: { body: products.slice(2), totalPages: 2 },
    });
    const offers = await Array.fromAsync(adapter.crawlCategory("gpu", ctx));

    expect(requested).toHaveLength(2);
    expect(snapshots).toEqual(["tarjetas-de-video/page-1.json", "tarjetas-de-video/page-2.json"]);
    expect(offers).toHaveLength(3);
    expect(offers[0]).toMatchObject({
      externalId: "5011",
      priceCash: 649_990,
      // regular_price (689.990) es el precio "antes" tachado, no el de tarjeta.
      priceCard: null,
      brand: "Asus",
      mpn: "DUAL-RTX4070S-O12G",
      gtin: null,
      stockQuantity: 3,
      imageUrls: ["https://tienda.example/wp-content/uploads/asus-dual-4070s.jpg"],
    });
  });

  test("respeta currency_minor_unit, decodifica entidades y detecta GTIN en el SKU", async () => {
    const { ctx } = fakeContext({ [api("tarjetas-de-video", 1)]: { body: [products[1]] } });
    const [offer] = await Array.fromAsync(adapter.crawlCategory("gpu", ctx));
    expect(offer).toMatchObject({
      title: "Procesador AMD Ryzen 7 7800X3D - AM5",
      priceCash: 419_990,
      priceCard: null,
      gtin: "0730143314930",
      mpn: null,
      inStock: false,
      stockQuantity: 0,
    });
  });

  test("con skuGtin: false, un SKU interno que pasa el dígito verificador no se toma como GTIN", async () => {
    const sinGtin = createWooCommerceAdapter({
      baseUrl: "https://tienda.example",
      sku: "internal",
      skuGtin: false,
      perPage: 2,
      categories: { gpu: ["tarjetas-de-video"] },
    });
    const { ctx } = fakeContext({ [api("tarjetas-de-video", 1)]: { body: [products[1]] } });
    const [offer] = await Array.fromAsync(sinGtin.crawlCategory("gpu", ctx));
    expect(offer).toMatchObject({ gtin: null, mpn: null, externalId: String(products[1]?.id) });
  });

  test("con attribute filtra por término del atributo en vez de categoría", async () => {
    const porAtributo = createWooCommerceAdapter({
      baseUrl: "https://tienda.example",
      sku: "internal",
      attribute: "pa_tipo",
      plainCategories: ["monitor"],
      perPage: 2,
      categories: { gpu: ["tarjeta-de-video"], monitor: ["monitores"] },
    });
    const url =
      "https://tienda.example/wp-json/wc/store/v1/products?attributes[0][attribute]=pa_tipo&attributes[0][slug][]=tarjeta-de-video&stock_status[]=instock&stock_status[]=outofstock&stock_status[]=onbackorder&per_page=2&page=1";
    const { ctx } = fakeContext({
      [url]: { body: [products[0]] },
      [api("monitores", 1)]: { body: [products[0]] },
    });
    expect(await Array.fromAsync(porAtributo.crawlCategory("gpu", ctx))).toHaveLength(1);
    expect(await Array.fromAsync(porAtributo.crawlCategory("monitor", ctx))).toHaveLength(1);
  });

  test("skipSku deja fuera los productos cuyo SKU calza con el patrón", async () => {
    const conSaltos = createWooCommerceAdapter({
      baseUrl: "https://tienda.example",
      sku: "internal",
      skipSku: /-PC(-|$)/,
      perPage: 2,
      categories: { gpu: ["tarjetas-de-video"] },
    });
    const { ctx } = fakeContext({
      [api("tarjetas-de-video", 1)]: {
        body: [
          { ...products[0], sku: "CPU-R7-5700X-PC" },
          { ...products[0], id: 9, sku: "CPU-R7-5700X" },
        ],
      },
    });
    const offers = await Array.fromAsync(conSaltos.crawlCategory("gpu", ctx));
    expect(offers.map((o) => o.externalId)).toEqual(["9"]);
  });

  test("un producto sin precio llega a normalize y termina en cuarentena", async () => {
    const { ctx } = fakeContext({ [api("tarjetas-de-video", 1)]: { body: [products[2]] } });
    const [offer] = await Array.fromAsync(adapter.crawlCategory("gpu", ctx));
    expect(normalizeOffer(offer, "gpu")).toMatchObject({ ok: false, reason: "schema:priceCash:too_small" });
  });

  test("con recargo configurado, la tarjeta se calcula sobre el precio efectivo", async () => {
    const withMarkup = createWooCommerceAdapter({
      baseUrl: "https://tienda.example",
      sku: "internal",
      perPage: 2,
      cardMarkup: 0.07,
      categories: { gpu: ["tarjetas-de-video"] },
    });
    const { ctx } = fakeContext({ [api("tarjetas-de-video", 1)]: { body: [products[0]] } });
    const [offer] = await Array.fromAsync(withMarkup.crawlCategory("gpu", ctx));
    expect(offer).toMatchObject({ priceCash: 649_990, priceCard: 695_489 });
  });

  test("con descuento por transferencia, price es la tarjeta", async () => {
    const cardFirst = createWooCommerceAdapter({
      baseUrl: "https://tienda.example",
      sku: "internal",
      perPage: 2,
      cashDiscount: 0.05,
      categories: { gpu: ["tarjetas-de-video"] },
    });
    const { ctx } = fakeContext({ [api("tarjetas-de-video", 1)]: { body: [products[0]] } });
    const [offer] = await Array.fromAsync(cardFirst.crawlCategory("gpu", ctx));
    expect(offer).toMatchObject({ priceCash: 617_491, priceCard: 649_990 });
  });

  test("categoría no vendida por la tienda no hace requests", async () => {
    const { ctx, requested } = fakeContext({});
    expect(await Array.fromAsync(adapter.crawlCategory("case", ctx))).toEqual([]);
    expect(requested).toEqual([]);
  });

  test("toma el P/N de la ficha cuando la tienda no publica el código", () => {
    const product: Parameters<typeof toRawOffer>[0] = {
      id: 1,
      name: "TARJETA DE VIDEO ZOTAC RTX 5060 8GB",
      permalink: "https://tienda.cl/p/1",
      sku: "69606",
      is_in_stock: true,
      prices: { price: "399900", regular_price: "399900", currency_minor_unit: 0 },
      images: [],
      attributes: [],
      description: "<p>P/N: 288-1N754-210Z6 ⚡ Tarjeta de video</p>",
    };
    expect(toRawOffer(product, "gpu", { sku: "internal" })).toMatchObject({
      mpn: "2881N754210Z6",
      // La ficha sin HTML va entera al normalizador.
      sourceText: "P/N: 288-1N754-210Z6 ⚡ Tarjeta de video",
    });
    expect(toRawOffer({ ...product, sku: "ZT-B50600H-10M" }, "gpu", { sku: "mpn" }).mpn).toBe("ZT-B50600H-10M");
    expect(toRawOffer({ ...product, description: "" }, "gpu", { sku: "internal" })).toMatchObject({
      mpn: null,
      sourceText: null,
    });
    for (const description of ["<p>P/N: RTX4060</p>", "<p>P/N: DDR5-6000</p>"])
      expect(toRawOffer({ ...product, description }, "gpu", { sku: "internal" }).mpn).toBeNull();
  });
});

describe("cliente HTTP", () => {
  const noSleep = async () => {};

  test("reintenta ante 503 y luego responde", async () => {
    let calls = 0;
    const http = createHttpClient({
      sleep: noSleep,
      fetch: (async () => {
        calls++;
        return calls < 3 ? new Response("down", { status: 503 }) : new Response("[]", { status: 200 });
      }) as unknown as typeof fetch,
    });
    const res = await http.get("https://tienda.example/api");
    expect(res.text).toBe("[]");
    expect(calls).toBe(3);
  });

  test("no reintenta un 404", async () => {
    let calls = 0;
    const http = createHttpClient({
      sleep: noSleep,
      fetch: (async () => {
        calls++;
        return new Response("no", { status: 404 });
      }) as unknown as typeof fetch,
    });
    expect(http.get("https://tienda.example/x")).rejects.toBeInstanceOf(HttpError);
    await Bun.sleep(0);
    expect(calls).toBe(1);
  });

  test("envía User-Agent identificable", async () => {
    let ua: string | null = null;
    const http = createHttpClient({
      sleep: noSleep,
      fetch: (async (_url: string, init: RequestInit) => {
        ua = new Headers(init.headers).get("user-agent");
        return new Response("ok");
      }) as unknown as typeof fetch,
    });
    await http.get("https://tienda.example/");
    expect(ua ?? "").toContain("FramerateBot");
  });

  test("get suma cabeceras extra sin perder el User-Agent", async () => {
    let headers = new Headers();
    const http = createHttpClient({
      sleep: noSleep,
      fetch: (async (_url: string, init: RequestInit) => {
        headers = new Headers(init.headers);
        return new Response("{}");
      }) as unknown as typeof fetch,
    });
    await http.get("https://tienda.example/", { headers: { "X-Requested-With": "XMLHttpRequest" } });
    expect(headers.get("x-requested-with")).toBe("XMLHttpRequest");
    expect(headers.get("accept")).toBe("application/json");
    expect(headers.get("user-agent") ?? "").toContain("FramerateBot");
  });

  test("un 429 sin Retry-After espera cada vez más; con 8 reintentos aguanta ~9 min de corte (Shopify, #241)", async () => {
    const waits: number[] = [];
    let calls = 0;
    const http = createHttpClient({
      retries: 8,
      sleep: async (ms) => {
        waits.push(ms);
      },
      fetch: (async () => {
        calls++;
        return calls < 9 ? new Response("local_rate_limited", { status: 429 }) : new Response("{}");
      }) as unknown as typeof fetch,
    });
    const res = await http.get("https://tienda.example/collections/x/products.json");
    expect(res.text).toBe("{}");
    expect(calls).toBe(9);
    // Sin `minIntervalMs` explícito el throttle también duerme 750 ms entre intentos: sólo cuentan las esperas por 429.
    const rateLimitWaits = waits.filter((ms) => ms >= 15_000);
    expect(rateLimitWaits).toEqual([15, 30, 45, 60, 75, 90, 105, 120].map((s) => s * 1000));
  });

  test("post envía JSON y reintenta como un GET", async () => {
    const seen: RequestInit[] = [];
    const http = createHttpClient({
      sleep: noSleep,
      fetch: (async (_url: string, init: RequestInit) => {
        seen.push(init);
        return seen.length < 2 ? new Response("lento", { status: 429 }) : new Response("{}");
      }) as unknown as typeof fetch,
    });
    await http.post("https://tienda.example/api", { page: "1" });
    expect(seen).toHaveLength(2);
    expect(seen[1]).toMatchObject({ method: "POST", body: '{"page":"1"}' });
    expect(new Headers(seen[1]?.headers).get("content-type")).toBe("application/json");
  });
});

describe("refresco WooCommerce", () => {
  const adapter = createWooCommerceAdapter({
    baseUrl: "https://tienda.example",
    sku: "mpn",
    categories: { gpu: ["tarjetas-de-video"] },
  });
  const include = (ids: string[]) =>
    `https://tienda.example/wp-json/wc/store/v1/products?include=${ids.join(",")}&${STOCK}per_page=100`;

  test("pide de a 100 ids, guarda un snapshot por tanda y copia la categoría del OfferRef", async () => {
    // 230 refs: las dos primeras son las del fixture, el resto la tienda ya no las devuelve.
    const refs = [
      ...products.slice(0, 2).map((p) => ({ externalId: String(p.id), url: p.permalink, category: "ram" as const })),
      ...Array.from({ length: 228 }, (_, i) => ({ externalId: String(9000 + i), url: "x", category: "gpu" as const })),
    ];
    const ids = refs.map((r) => r.externalId);
    const { ctx, requested, snapshots } = fakeContext({
      [include(ids.slice(0, 100))]: { body: products },
      [include(ids.slice(100, 200))]: { body: [] },
      [include(ids.slice(200))]: { body: [] },
    });
    const offers = await Array.fromAsync(adapter.refreshOffers?.(refs, ctx) ?? []);

    expect(requested).toHaveLength(3);
    expect(snapshots).toEqual(["refresh/chunk-1.json", "refresh/chunk-2.json", "refresh/chunk-3.json"]);
    // El tercer producto del fixture no se pidió: la respuesta de más se ignora.
    expect(offers.map((o) => [o.externalId, o.category])).toEqual([
      [String(products[0]?.id), "ram"],
      [String(products[1]?.id), "ram"],
    ]);
  });
});
