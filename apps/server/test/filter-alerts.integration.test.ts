import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiErrorSchema, FilterAlertListSchema, MAX_ACTIVE_FILTER_ALERTS } from "@framerate/contracts";
import type { Db } from "@framerate/database";
import { createTestD1, resetD1 } from "@framerate/database/testing";
import { createApp } from "@/app";
import type { Env } from "@/env";
import { createUser, refreshSummaries, seedCatalog, sessionHeaders, testEnv, WEB_ORIGIN } from "./helpers";

let d1: D1Database;
let db: Db;
let dispose: () => Promise<void>;
let env: Env;
let seed: Awaited<ReturnType<typeof seedCatalog>>;
let ana: string;
let beto: string;
const app = createApp();

// En el seed, `asus` (GPU, 12 GB de VRAM) tiene stock a $599.990; `msi` no tiene stock ni atributos.
const VRAM_12 = "spec=vram:12";

beforeAll(async () => {
  ({ d1, db, dispose } = await createTestD1());
  ({ env } = testEnv(d1));
});
afterAll(() => dispose());
beforeEach(async () => {
  await resetD1(d1);
  seed = await seedCatalog(db);
  ana = await createUser(env, db, { name: "Ana", username: "ana", email: "ana@example.com" });
  beto = await createUser(env, db, { name: "Beto", username: "beto", email: "beto@example.com" });
});

async function call(actor: string, path: string, method = "GET", body?: unknown) {
  const headers = new Headers({ "content-type": "application/json", "cf-connecting-ip": "203.0.113.7" });
  if (actor !== "anon") {
    for (const [k, v] of await sessionHeaders(env, actor)) headers.set(k, v);
    headers.set("origin", WEB_ORIGIN);
  }
  return app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }, env);
}
const put = (actor: string, filters: string, targetPrice: number, category = "gpu") =>
  call(actor, "/v1/me/filter-alerts", "PUT", { category, filters, targetPrice });
const list = async (actor: string) =>
  FilterAlertListSchema.parse(await (await call(actor, "/v1/me/filter-alerts")).json()).alerts;
const code = async (res: Response) => ApiErrorSchema.parse(await res.json()).error.code;
const rows = () => db.query.selectFrom("filter_alerts").selectAll().execute();

describe("crear una alerta de búsqueda", () => {
  test("sin sesión no se crea nada", async () => {
    expect((await put("anon", VRAM_12, 500_000)).status).toBe(401);
    expect(await rows()).toHaveLength(0);
  });

  test("queda activa con la categoría, los filtros canónicos y el objetivo", async () => {
    expect((await put(ana, "spec=vram:12&brand=asus&max_price=900000&sort=price_asc", 550_000)).status).toBe(200);
    expect(await rows()).toMatchObject([
      { category: "gpu", filters: "brand=asus&spec=vram%3A12", target_price: 550_000, notified_at: null },
    ]);
  });

  test("los mismos filtros en otro orden reemplazan el objetivo y reactivan la alerta", async () => {
    await put(ana, "spec=vram:12&brand=asus", 550_000);
    await db.query
      .updateTable("filter_alerts")
      .set({ notified_at: "2026-12-01T00:00:00.000Z", notified_price: 549_990, notified_product_id: seed.asus })
      .execute();
    expect((await put(ana, "brand=asus&spec=vram:12", 520_000)).status).toBe(200);
    expect(await rows()).toMatchObject([
      { target_price: 520_000, notified_at: null, notified_price: null, notified_product_id: null },
    ]);
  });

  test("una categoría que no existe o un filtro ajeno se rechazan", async () => {
    expect((await put(ana, VRAM_12, 500_000, "no-existe")).status).toBe(400);
    const res = await put(ana, "spec=casLatency:16", 500_000);
    expect(res.status).toBe(400);
    expect(await code(res)).toBe("invalid_filters");
    expect(await rows()).toHaveLength(0);
  });

  test("el objetivo tiene que ser menor que el más barato de hoy", async () => {
    for (const target of [599_990, 700_000]) {
      const res = await put(ana, VRAM_12, target);
      expect(res.status).toBe(400);
      expect(await code(res)).toBe("target_not_below_price");
    }
    expect(await rows()).toHaveLength(0);
  });

  test("una búsqueda sin resultados acepta cualquier objetivo", async () => {
    expect((await put(ana, "spec=vram:24", 900_000)).status).toBe(200);
  });

  test("un producto más barato sin el dato no cuenta como el más barato", async () => {
    const at = new Date().toISOString();
    const { id } = await db.query
      .insertInto("products")
      .values({
        slug: "sin-dato",
        name: "GPU sin dato",
        category: "gpu",
        brand: "X",
        attributes: "{}",
        created_at: at,
        updated_at: at,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    await db.query
      .insertInto("listings")
      .values({
        store_id: seed.alfa,
        product_id: id,
        external_id: "sin-dato",
        url: "https://tienda.cl/p/sin-dato",
        title: "oferta sin dato",
        category: "gpu",
        price_cash: 300_000,
        price_card: 300_000,
        in_stock: 1,
        first_seen_at: at,
        last_seen_at: at,
        updated_at: at,
      })
      .execute();
    await refreshSummaries(db);
    // Sin filtros de especificación, el de $300.000 sí es el más barato.
    expect((await put(ana, "", 400_000)).status).toBe(400);
    expect((await put(ana, VRAM_12, 400_000)).status).toBe(200);
    expect((await list(ana))[0]?.cheapest).toMatchObject({ slug: "asus-dual-rtx-4070-super-oc-12gb", price: 599_990 });
  });
});

describe("el tope de alertas de búsqueda activas", () => {
  beforeEach(async () => {
    for (let i = 0; i < MAX_ACTIVE_FILTER_ALERTS; i++) await put(ana, `minPrice=${i + 1}`, 1000 + i);
  });

  test("con el tope lleno no entra otra, pero sí cambia el objetivo de una que ya está", async () => {
    const res = await put(ana, VRAM_12, 550_000);
    expect(res.status).toBe(409);
    expect(await code(res)).toBe("filter_alert_limit");
    expect((await put(ana, "minPrice=1", 2000)).status).toBe(200);
  });

  test("las cumplidas no cuentan", async () => {
    const [first] = await rows();
    await db.query
      .updateTable("filter_alerts")
      .set({ notified_at: "2026-12-01T00:00:00.000Z" })
      .where("id", "=", first?.id ?? 0)
      .execute();
    expect((await put(ana, VRAM_12, 550_000)).status).toBe(200);
  });
});

describe("ver y borrar", () => {
  test("la lista trae la activa con el más barato de hoy y la cumplida con su aviso", async () => {
    await put(ana, VRAM_12, 550_000);
    await put(ana, "brand=asus", 500_000);
    await db.query
      .updateTable("filter_alerts")
      .set({ notified_at: "2026-12-01T00:00:00.000Z", notified_price: 499_990, notified_product_id: seed.asus })
      .where("filters", "=", "brand=asus")
      .execute();
    const alerts = await list(ana);
    expect(alerts).toHaveLength(2);
    expect(alerts.find((a) => a.filters === "spec=vram%3A12")).toMatchObject({
      category: "gpu",
      targetPrice: 550_000,
      cheapest: { price: 599_990 },
      notifiedAt: null,
    });
    expect(alerts.find((a) => a.filters === "brand=asus")).toMatchObject({
      cheapest: null,
      notifiedAt: "2026-12-01T00:00:00.000Z",
      notifiedPrice: 499_990,
      notifiedProduct: { slug: "asus-dual-rtx-4070-super-oc-12gb" },
    });
    expect(await list(beto)).toHaveLength(0);
  });

  test("cada cuenta quita sólo las suyas", async () => {
    await put(ana, VRAM_12, 550_000);
    const [alert] = await rows();
    const other = await call(beto, `/v1/me/filter-alerts/${alert?.id}`, "DELETE");
    expect(other.status).toBe(404);
    expect(await code(other)).toBe("filter_alert_not_found");
    expect(await rows()).toHaveLength(1);
    expect((await call(ana, `/v1/me/filter-alerts/${alert?.id}`, "DELETE")).status).toBe(204);
    expect(await rows()).toHaveLength(0);
    expect((await call(ana, "/v1/me/filter-alerts/abc", "DELETE")).status).toBe(404);
  });
});
