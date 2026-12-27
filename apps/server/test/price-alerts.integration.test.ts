import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiErrorSchema, MAX_ACTIVE_PRICE_ALERTS, PriceAlertListSchema } from "@framerate/contracts";
import type { Db } from "@framerate/database";
import { createTestD1, resetD1 } from "@framerate/database/testing";
import { createApp } from "@/app";
import type { Env } from "@/env";
import { createUser, seedCatalog, sessionHeaders, testEnv, WEB_ORIGIN } from "./helpers";

let d1: D1Database;
let db: Db;
let dispose: () => Promise<void>;
let env: Env;
let seed: Awaited<ReturnType<typeof seedCatalog>>;
let ana: string;
const app = createApp();

beforeAll(async () => {
  ({ d1, db, dispose } = await createTestD1());
  ({ env } = testEnv(d1));
});
afterAll(() => dispose());
beforeEach(async () => {
  await resetD1(d1);
  // `asus` tiene stock a $599.990; `msi` no tiene stock.
  seed = await seedCatalog(db);
  await db.query.updateTable("products").set({ published_at: new Date().toISOString() }).execute();
  ana = await createUser(env, db, { name: "Ana", username: "ana", email: "ana@example.com" });
});

async function call(actor: string, path: string, method = "GET", body?: unknown) {
  const headers = new Headers({ "content-type": "application/json", "cf-connecting-ip": "203.0.113.7" });
  if (actor !== "anon") {
    for (const [k, v] of await sessionHeaders(env, actor)) headers.set(k, v);
    headers.set("origin", WEB_ORIGIN);
  }
  return app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }, env);
}
const put = (actor: string, product: number, targetPrice: number) =>
  call(actor, `/v1/me/price-alerts/${product}`, "PUT", { targetPrice });
const list = async (actor: string) =>
  PriceAlertListSchema.parse(await (await call(actor, "/v1/me/price-alerts")).json()).alerts;
const code = async (res: Response) => ApiErrorSchema.parse(await res.json()).error.code;
const rows = () => db.query.selectFrom("price_alerts").selectAll().execute();

describe("crear una alerta", () => {
  test("sin sesión no se crea nada", async () => {
    expect((await put("anon", seed.asus, 500_000)).status).toBe(401);
    expect(await rows()).toHaveLength(0);
  });

  test("queda activa con su objetivo", async () => {
    expect((await put(ana, seed.asus, 550_000)).status).toBe(200);
    expect(await list(ana)).toMatchObject([
      { product: { id: seed.asus, bestPrice: 599_990 }, targetPrice: 550_000, notifiedAt: null },
    ]);
  });

  test("el objetivo tiene que ser menor que el precio de hoy", async () => {
    for (const target of [599_990, 700_000]) {
      const res = await put(ana, seed.asus, target);
      expect(res.status).toBe(400);
      expect(await code(res)).toBe("target_not_below_price");
    }
    expect(await rows()).toHaveLength(0);
  });

  test("un producto sin stock acepta cualquier objetivo, hasta el tope de ocho dígitos", async () => {
    expect((await put(ana, seed.msi, 900_000)).status).toBe(200);
    expect((await put(ana, seed.msi, 99_999_999)).status).toBe(200);
    expect((await put(ana, seed.msi, 100_000_000)).status).toBe(400);
  });

  test("otra sobre el mismo producto reemplaza el objetivo y la reactiva", async () => {
    await put(ana, seed.asus, 550_000);
    await db.query
      .updateTable("price_alerts")
      .set({ notified_at: "2026-12-01T00:00:00.000Z", notified_price: 549_990 })
      .execute();
    expect((await put(ana, seed.asus, 520_000)).status).toBe(200);
    expect(await rows()).toMatchObject([{ target_price: 520_000, notified_at: null, notified_price: null }]);
  });

  test("un producto que no existe o un precio inválido se rechazan", async () => {
    expect((await put(ana, 999_999, 100)).status).toBe(404);
    expect((await put(ana, seed.asus, 0)).status).toBe(400);
    expect((await put(ana, seed.asus, 10.5)).status).toBe(400);
  });
});

describe("tope de alertas activas", () => {
  beforeEach(async () => {
    const now = new Date().toISOString();
    // De a una: D1 acepta 100 parámetros por consulta.
    for (let i = 0; i < MAX_ACTIVE_PRICE_ALERTS; i++) {
      const product = await db.query
        .insertInto("products")
        .values({
          slug: `relleno-${i}`,
          name: `Relleno ${i}`,
          category: "gpu",
          search: "relleno",
          published_at: now,
          created_at: now,
          updated_at: now,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      await db.query
        .insertInto("price_alerts")
        .values({ user_id: ana, product_id: product.id, target_price: 1000, created_at: now })
        .execute();
    }
  });

  test("con el tope lleno no entra otra, pero sí cambia el objetivo de una que ya está", async () => {
    const res = await put(ana, seed.asus, 550_000);
    expect(res.status).toBe(409);
    expect(await code(res)).toBe("price_alert_limit");
    const [first] = await rows();
    expect((await put(ana, first?.product_id ?? 0, 2000)).status).toBe(200);
  });

  test("las cumplidas no cuentan", async () => {
    const [first] = await rows();
    await db.query
      .updateTable("price_alerts")
      .set({ notified_at: "2026-12-01T00:00:00.000Z" })
      .where("id", "=", first?.id ?? 0)
      .execute();
    expect((await put(ana, seed.asus, 550_000)).status).toBe(200);
  });
});

describe("ver y borrar", () => {
  test("la lista trae activas y cumplidas, con el aviso", async () => {
    await put(ana, seed.asus, 550_000);
    await put(ana, seed.msi, 300_000);
    await db.query
      .updateTable("price_alerts")
      .set({ notified_at: "2026-12-01T00:00:00.000Z", notified_price: 299_990 })
      .where("product_id", "=", seed.msi)
      .execute();
    const alerts = await list(ana);
    expect(alerts).toHaveLength(2);
    expect(alerts.find((a) => a.product.id === seed.msi)).toMatchObject({
      notifiedAt: "2026-12-01T00:00:00.000Z",
      notifiedPrice: 299_990,
    });
  });

  test("borrar la propia la elimina; la de otra cuenta responde 404 y no cambia", async () => {
    const beto = await createUser(env, db, { name: "Beto", username: "beto", email: "beto@example.com" });
    await put(ana, seed.asus, 550_000);
    expect((await call(beto, `/v1/me/price-alerts/${seed.asus}`, "DELETE")).status).toBe(404);
    expect(await list(beto)).toHaveLength(0);
    expect(await rows()).toHaveLength(1);
    expect((await call(ana, `/v1/me/price-alerts/${seed.asus}`, "DELETE")).status).toBe(204);
    expect(await rows()).toHaveLength(0);
  });

  test("al eliminar la cuenta se van sus alertas", async () => {
    await put(ana, seed.asus, 550_000);
    expect((await call(ana, "/v1/me", "DELETE", { confirm: "ana" })).status).toBe(204);
    expect(await rows()).toHaveLength(0);
  });
});
