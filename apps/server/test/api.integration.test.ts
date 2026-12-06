import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiErrorSchema,
  type BrandCount,
  PricePointSchema,
  PriceRangeSchema,
  ProductDetailSchema,
  ProductPageSchema,
  SitemapSchema,
} from "@framerate/contracts";
import type { Db } from "@framerate/database";
import { createTestD1 } from "@framerate/database/testing";
import { z } from "zod";
import { createApp } from "@/app";
import type { Env } from "@/env";
import { daysAgo, refreshSummaries, seedCatalog, testEnv } from "./helpers";

/** API HTTP de punta a punta; las respuestas se validan contra `@framerate/contracts`. */

let db: Db;
let dispose: () => Promise<void>;
let env: Env;
const crawlRequests: Parameters<Env["INGEST"]["enqueueCrawls"]>[0][] = [];
let refuseUnknownStore = false;
const app = createApp();
const get = (path: string, init?: RequestInit) => app.request(path, init, env);
const code = async (res: Response) => ApiErrorSchema.parse(await res.json()).error.code;

beforeAll(async () => {
  let d1: D1Database;
  ({ d1, db, dispose } = await createTestD1());
  ({ env } = testEnv(d1, {
    enqueueCrawls: async (request) => {
      crawlRequests.push(request);
      return refuseUnknownStore ? { ok: false, error: "unknown_store" } : { ok: true, enqueued: 1 };
    },
  }));
  const seed = await seedCatalog(db);
  await db.query
    .insertInto("product_identifiers")
    .values({ kind: "mpn", value: "DUALRTX4070SO12G", product_id: seed.asus })
    .execute();
  await db.query
    .insertInto("product_slug_redirects")
    .values({ old_slug: "asus-dual-4070s-viejo", product_id: seed.asus, created_at: new Date().toISOString() })
    .execute();
  // Producto que la tienda dejó de publicar: su única oferta quedó inactiva.
  const at = daysAgo(10);
  const { id: retirado } = await db.query
    .insertInto("products")
    .values({
      slug: "corsair-rm750e-750w",
      name: "Corsair RM750e 750W",
      category: "psu",
      brand: "Corsair",
      created_at: at,
      updated_at: at,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  await db.query
    .insertInto("listings")
    .values({
      store_id: seed.alfa,
      product_id: retirado,
      external_id: "retirada",
      url: "https://alfa.cl/p/retirada",
      title: "oferta retirada",
      category: "psu",
      price_cash: 89_990,
      price_card: 89_990,
      in_stock: 0,
      is_active: 0,
      first_seen_at: at,
      last_seen_at: at,
      updated_at: at,
    })
    .execute();
});
afterAll(() => dispose());

describe("API pública", () => {
  test("la imagen del proxy del sistema anterior redirige a la imagen para compartir del sitio", async () => {
    const res = await get("/v1/images/product-images/og/kingston-16gb--1768446227502.png");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe(`${env.WEB_ORIGIN}/og-image.png`);
  });

  test("GET /health", async () => {
    expect((await (await get("/health")).json()) as object).toEqual({ status: "ok" });
  });

  test("Server-Timing cuenta los viajes a D1 del request", async () => {
    expect((await get("/health")).headers.get("server-timing")).toMatch(/^d1;dur=0;desc="0 viajes"/);
    expect((await get("/v1/products?category=gpu")).headers.get("server-timing")).toMatch(/desc="[1-9]\d* viajes"/);
  });

  test("Server-Timing suma el tiempo de sesión cuando la ruta la pide", async () => {
    const res = await get("/v1/me", { headers: { cookie: "framerate.session_token=x.y" } });
    expect(res.headers.get("server-timing")).toMatch(/session;dur=\d+.*d1;dur=/);
  });

  test("el listado sólo muestra productos con stock, con su mejor precio y ofertas", async () => {
    const res = await get("/v1/products?category=gpu&sort=price_asc");
    expect(res.status).toBe(200);
    const page = ProductPageSchema.parse(await res.json());
    // La MSI no tiene stock en ninguna tienda: fuera de las listas (su ficha sigue, ver abajo).
    expect(page.total).toBe(1);
    expect(page.items.map((p) => [p.name, p.bestPrice, p.offerCount])).toEqual([
      ["ASUS Dual RTX 4070 SUPER OC 12GB", 599_990, 2],
    ]);
  });

  test("la ficha de un producto sin stock sigue accesible (enlaces y SEO)", async () => {
    const res = await get("/v1/products/msi-rtx-4060-ventus-2x-8gb");
    expect(res.status).toBe(200);
    expect(ProductDetailSchema.parse(await res.json()).offers.map((o) => o.inStock)).toEqual([false]);
  });

  test("búsqueda por texto (con prefijos)", async () => {
    const search = ProductPageSchema.parse(await (await get("/v1/products?q=ryz 7800")).json());
    expect(search.items.map((p) => p.category)).toEqual(["cpu"]);
  });

  test("detalle con ofertas ordenadas e historial sólo con cambios", async () => {
    const list = ProductPageSchema.parse(await (await get("/v1/products?q=4070")).json());
    const slug = list.items[0]?.slug ?? "";
    const detail = ProductDetailSchema.parse(await (await get(`/v1/products/${slug}`)).json());
    expect(detail.offers.map((o) => [o.store.slug, o.priceCash])).toEqual([
      ["beta", 599_990],
      ["alfa", 650_000],
    ]);
    expect(detail.attributes).toMatchObject({ chipset: "rtx 4070 super", vram: 12 });

    const history = z
      .object({ items: z.array(PricePointSchema) })
      .parse(await (await get(`/v1/products/${slug}/price-history`)).json());
    expect(history.items.map((p) => [p.store, p.priceCash])).toEqual([
      ["alfa", 650_000],
      ["beta", 639_990],
      ["beta", 599_990],
    ]);
  });

  test("la foto sale de la copia propia en R2 (con transformación) y, si la copia falló, de la tienda", async () => {
    const asus = "asus-dual-rtx-4070-super-oc-12gb";
    await db.query
      .updateTable("products")
      .set({ image_url: "https://alfa.cl/asus.png", image_key: "products/abc.webp" })
      .where("slug", "=", asus)
      .execute();
    await db.query
      .updateTable("products")
      .set({ image_url: "https://alfa.cl/ryzen.jpg", image_checked_at: "2026-12-01T00:00:00.000Z" })
      .where("slug", "=", "amd-ryzen-7-7800x3d")
      .execute();
    const cdn = "https://cdn.framerate.cl/products/abc.webp";

    env.ASSETS_BASE_URL = "https://cdn.framerate.cl/";
    try {
      const list = ProductPageSchema.parse(await (await get("/v1/products?sort=name")).json());
      expect(list.items.map((p) => p.imageUrl)).toEqual(["https://alfa.cl/ryzen.jpg", cdn]);
      expect(ProductDetailSchema.parse(await (await get(`/v1/products/${asus}`)).json()).imageUrl).toBe(cdn);
    } finally {
      env.ASSETS_BASE_URL = undefined;
    }
    // Sin dominio del bucket configurado (desarrollo local), la de la tienda.
    expect(ProductDetailSchema.parse(await (await get(`/v1/products/${asus}`)).json()).imageUrl).toBe(
      "https://alfa.cl/asus.png",
    );
  });

  test("errores con formato único", async () => {
    const notFound = await get("/v1/products/no-existe");
    expect(notFound.status).toBe(404);
    expect(ApiErrorSchema.parse(await notFound.json()).error.code).toBe("product_not_found");

    const invalid = await get("/v1/products?category=tostadoras");
    expect(invalid.status).toBe(400);
    expect(ApiErrorSchema.parse(await invalid.json()).error.code).toBe("invalid_request");
  });

  test("categorías y tiendas", async () => {
    const categories = (await (await get("/v1/categories")).json()) as {
      items: { id: string; productCount: number }[];
    };
    expect(categories.items.find((c) => c.id === "gpu")?.productCount).toBe(1);
    const stores = (await (await get("/v1/stores")).json()) as { items: { slug: string; offerCount: number }[] };
    expect(stores.items.map((s) => [s.slug, s.offerCount])).toEqual([
      ["alfa", 3],
      ["beta", 1],
    ]);
  });
});

describe("catálogo: filtros, orden y datos auxiliares", () => {
  const list = async (qs: string) => ProductPageSchema.parse(await (await get(`/v1/products?${qs}`)).json());
  const names = (page: { items: { name: string }[] }) => page.items.map((p) => p.name);

  test("cada producto trae id, MPN y su mejor precio", async () => {
    const [asus, ...rest] = (await list("category=gpu&sort=name")).items;
    expect(asus).toMatchObject({ mpn: "DUALRTX4070SO12G", bestPrice: 599_990 });
    expect(asus?.id).toBeGreaterThan(0);
    expect(rest).toEqual([]);
  });

  test("el mejor precio con tarjeta es el mínimo entre ofertas con stock, aunque sea de otra tienda", async () => {
    // beta tiene el mejor efectivo (599.990) pero un recargo alto con tarjeta; alfa cobra 650.000 en ambos.
    await db.query.updateTable("listings").set({ price_card: 669_990 }).where("external_id", "=", "9").execute();
    await refreshSummaries(db);
    try {
      const [asus] = (await list("category=gpu&sort=name")).items;
      expect(asus).toMatchObject({ bestPrice: 599_990, bestCardPrice: 650_000 });
      const detail = ProductDetailSchema.parse(await (await get(`/v1/products/${asus?.slug}`)).json());
      expect(detail).toMatchObject({ bestPrice: 599_990, bestCardPrice: 650_000 });
      // Sin stock no hay mejor precio con tarjeta.
      const msi = ProductDetailSchema.parse(await (await get("/v1/products/msi-rtx-4060-ventus-2x-8gb")).json());
      expect(msi.bestCardPrice).toBeNull();
    } finally {
      await db.query.updateTable("listings").set({ price_card: 599_990 }).where("external_id", "=", "9").execute();
      await refreshSummaries(db);
    }
  });

  test("filtra por marca (por slug o por nombre) y por rango de precio", async () => {
    expect(names(await list("category=gpu&brand=asus"))).toEqual(["ASUS Dual RTX 4070 SUPER OC 12GB"]);
    expect(names(await list("category=gpu&brand=ASUS"))).toEqual(["ASUS Dual RTX 4070 SUPER OC 12GB"]);
    expect(names(await list("category=gpu&maxPrice=600000"))).toEqual(["ASUS Dual RTX 4070 SUPER OC 12GB"]);
    expect((await list("category=gpu&maxPrice=500000")).total).toBe(0);
    expect((await list("category=gpu&brand=msi")).total).toBe(0);
  });

  test("ordena por nombre y por popularidad (views_7d)", async () => {
    expect(names(await list("sort=name"))).toEqual(["AMD Ryzen 7 7800X3D", "ASUS Dual RTX 4070 SUPER OC 12GB"]);
    await db.query.updateTable("products").set({ views_7d: 3 }).where("slug", "=", "amd-ryzen-7-7800x3d").execute();
    expect(names(await list("sort=popularity"))[0]).toBe("AMD Ryzen 7 7800X3D");
  });

  test("una vista de ficha va a Analytics Engine, no a D1", async () => {
    const points: AnalyticsEngineDataPoint[] = [];
    env.ANALYTICS = { writeDataPoint: (p) => p && points.push(p) };
    try {
      expect((await get("/v1/products/amd-ryzen-7-7800x3d/view", { method: "POST" })).status).toBe(204);
      expect(points).toEqual([{ indexes: ["amd-ryzen-7-7800x3d"], blobs: ["view", "amd-ryzen-7-7800x3d"] }]);
      expect((await get(`/v1/products/${"a".repeat(101)}/view`, { method: "POST" })).status).toBe(400);
      expect((await get("/v1/products/Hola%20Mundo/view", { method: "POST" })).status).toBe(400);
      expect(points).toHaveLength(1);
    } finally {
      env.ANALYTICS = undefined;
    }
  });

  test("marcas con conteo y rango de precios de una categoría, sólo con stock", async () => {
    const brands = (await (await get("/v1/categories/tarjetas-de-video/brands")).json()) as { items: BrandCount[] };
    expect(brands.items).toEqual([{ name: "ASUS", slug: "asus", count: 1 }]);
    expect(PriceRangeSchema.parse(await (await get("/v1/categories/tarjetas-de-video/price-range")).json())).toEqual({
      min: 599_990,
      max: 599_990,
    });
    const unknown = await get("/v1/categories/tostadoras/brands");
    expect(unknown.status).toBe(404);
    expect(await code(unknown)).toBe("category_not_found");
  });

  test("redirección de un slug antiguo al vigente", async () => {
    expect((await (await get("/v1/products/redirects/asus-dual-4070s-viejo")).json()) as object).toEqual({
      slug: "asus-dual-rtx-4070-super-oc-12gb",
    });
    expect((await get("/v1/products/redirects/nada")).status).toBe(404);
  });

  // #145: las fichas del sistema anterior cierran en un id de 13 dígitos con uno o dos guiones.
  test("un slug del sistema anterior va a la ficha de hoy por su MPN o por el slug sin sufijo", async () => {
    const to = async (slug: string) => (await get(`/v1/products/redirects/${slug}`)).json();
    expect(await to("12gb-gddr6x-dual-rtx4070s-o12g-1782355372370")).toEqual({
      slug: "asus-dual-rtx-4070-super-oc-12gb",
    });
    expect(await to("asus-dual-rtx-4070-super-oc-12gb--1768100912220")).toEqual({
      slug: "asus-dual-rtx-4070-super-oc-12gb",
    });
    expect((await get("/v1/products/redirects/480gb-2-5-sata-mv480gb-1782433181001")).status).toBe(404);
  });

  // #194: una ficha de v2 borrada cuyo producto volvió a entrar con otro nombre.
  test("un slug de v2 que ya no existe va a la ficha de hoy por su MPN", async () => {
    expect(
      (await (await get("/v1/products/redirects/asus-dual-rtx-4070s-dual-rtx4070s-o12g")).json()) as object,
    ).toEqual({
      slug: "asus-dual-rtx-4070-super-oc-12gb",
    });
    expect((await get("/v1/products/redirects/cougar-unity360-fb-argb-360mm-negro")).status).toBe(404);
  });

  test("un producto sin ofertas activas conserva su ficha y no aparece en el catálogo", async () => {
    const detail = ProductDetailSchema.parse(await (await get("/v1/products/corsair-rm750e-750w")).json());
    expect(detail.offers).toEqual([]);
    expect(detail.bestPrice).toBeNull();
    const page = ProductPageSchema.parse(await (await get("/v1/products?category=psu")).json());
    expect(page.items).toEqual([]);
  });

  test("mapa del sitio con productos, categorías con productos y tiendas", async () => {
    const map = SitemapSchema.parse(await (await get("/v1/sitemap")).json());
    expect(map.products.sort()).toEqual([
      "amd-ryzen-7-7800x3d",
      "asus-dual-rtx-4070-super-oc-12gb",
      "corsair-rm750e-750w",
      "msi-rtx-4060-ventus-2x-8gb",
    ]);
    expect(map.categories).toEqual(["tarjetas-de-video", "procesadores"]);
    expect(map.stores).toEqual(["alfa", "beta"]);
  });
});

describe("API admin", () => {
  const auth = { headers: { authorization: "Bearer test-admin-token", "content-type": "application/json" } };

  test("sin token → 401", async () => {
    expect((await get("/v1/admin/crawls")).status).toBe(401);
    expect((await get("/v1/admin/crawls", { headers: { authorization: "Bearer otro" } })).status).toBe(401);
  });

  test("pide a ingest que encole (la API no toca la cola ni conoce las tiendas)", async () => {
    crawlRequests.length = 0;
    const res = await get("/v1/admin/crawls", {
      ...auth,
      method: "POST",
      body: JSON.stringify({ store: "tectec", category: "gpu" }),
    });
    expect(res.status).toBe(202);
    expect((await res.json()) as object).toEqual({ enqueued: 1 });
    expect(crawlRequests).toEqual([{ store: "tectec", category: "gpu", requestedBy: "admin-token" }]);
  });

  test("un token adicional con nombre también es admin y la auditoría dice de quién es", async () => {
    crawlRequests.length = 0;
    const res = await get("/v1/admin/crawls", {
      method: "POST",
      headers: { authorization: "Bearer test-ignacio-token", "content-type": "application/json" },
      body: JSON.stringify({ store: "tectec" }),
    });
    expect(res.status).toBe(202);
    expect(crawlRequests).toEqual([{ store: "tectec", requestedBy: "admin-token:ignacio" }]);
  });

  test("tienda desconocida según ingest → 400 con código", async () => {
    refuseUnknownStore = true;
    const res = await get("/v1/admin/crawls", { ...auth, method: "POST", body: JSON.stringify({ store: "nada" }) });
    refuseUnknownStore = false;
    expect(res.status).toBe(400);
    expect(ApiErrorSchema.parse(await res.json()).error.code).toBe("unknown_store");
  });

  test("historial de corridas y cuarentena", async () => {
    const store = await db.query.selectFrom("stores").select("id").where("slug", "=", "alfa").executeTakeFirstOrThrow();
    await db.query
      .insertInto("crawl_runs")
      .values({
        id: "run-1",
        store_id: store.id,
        category: "gpu",
        status: "succeeded",
        started_at: daysAgo(1),
        stats: JSON.stringify({ seen: 3, valid: 2, quarantined: 1 }),
      })
      .execute();
    await db.query
      .insertInto("quarantine")
      .values({
        run_id: "run-1",
        store_id: store.id,
        external_id: "77",
        reason: "price:out_of_range",
        payload: JSON.stringify({ title: "Soporte" }),
        created_at: daysAgo(1),
      })
      .execute();

    const runs = (await (await get("/v1/admin/crawls", auth)).json()) as {
      items: { id: string; store: string; status: string; stats: { seen: number } }[];
    };
    expect(runs.items).toMatchObject([{ id: "run-1", store: "alfa", status: "succeeded", stats: { seen: 3 } }]);
    const quarantine = (await (await get("/v1/admin/quarantine?runId=run-1", auth)).json()) as {
      items: { reason: string; payload: { title: string } }[];
    };
    expect(quarantine.items).toMatchObject([{ reason: "price:out_of_range", payload: { title: "Soporte" } }]);
  });
});
