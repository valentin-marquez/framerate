import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { Db } from "@framerate/database";
import { all, createTestD1, resetD1 } from "@framerate/database/testing";
import { filterAlertEmail, priceAlertEmail, render } from "@framerate/emails";
import {
  type CheapestOf,
  cheapestFromServer,
  HOURLY_BATCH,
  MAX_SEARCHES,
  MONTHLY_CAP,
  sendFilterAlerts,
  sendPriceAlerts,
} from "@/features/price-alerts/send";
import type { Mailer } from "@/shared/email";

let d1: D1Database;
let db: Db;
let dispose: () => Promise<void>;

beforeAll(async () => {
  ({ d1, db, dispose } = await createTestD1());
});
afterAll(() => dispose());

const NOW = "2026-12-27T12:00:00.000Z";
const DDR4_CL16 = "spec=casLatency%3A16&spec=type%3Addr4";
let sent: Array<{ to: string; subject: string; text: string }>;
let delivers: boolean;
let asked: string[];
/** Lo que el catálogo responde por búsqueda: un producto, null (nada cumple) o "down" (no responde). */
let catalog: Record<string, { id: number; slug: string; name: string; price: number } | null | "down">;
let d35: number;

const mailer: Mailer = async (to, build) => {
  if (!delivers) return null;
  const email = build({ filterAlertEmail, priceAlertEmail } as unknown as Parameters<typeof build>[0]);
  sent.push({ to, subject: email.subject, text: await render(email.element, { plainText: true }) });
  return "msg-1";
};
const cheapestOf: CheapestOf = async (category, filters) => {
  asked.push(`${category}?${filters}`);
  const found = catalog[filters];
  if (found === "down") throw new Error("catálogo respondió 503");
  return found ?? null;
};
const run = (now = NOW, used = 0) => sendFilterAlerts(db, now, mailer, cheapestOf, used);

async function user(id: string) {
  await db.query
    .insertInto("users")
    .values({ id, email: `${id}@x.cl`, username: id, display_name: id, created_at: NOW, updated_at: NOW })
    .execute();
}
async function product(slug: string, name: string) {
  const { id } = await db.query
    .insertInto("products")
    .values({ slug, name, category: "ram", created_at: NOW, updated_at: NOW })
    .returning("id")
    .executeTakeFirstOrThrow();
  return id;
}
const alertOn = (user_id: string, filters: string, target_price: number) =>
  db.query
    .insertInto("filter_alerts")
    .values({ user_id, category: "ram", filters, target_price, created_at: NOW })
    .execute();
const alerts = () => db.query.selectFrom("filter_alerts").selectAll().orderBy("id").execute();

beforeEach(async () => {
  await resetD1(d1);
  sent = [];
  asked = [];
  delivers = true;
  await user("ana");
  const { id: store } = await db.query
    .insertInto("stores")
    .values({ slug: "alfa", name: "Alfa", url: "https://alfa.cl", domain: "alfa.cl", created_at: NOW })
    .returning("id")
    .executeTakeFirstOrThrow();
  d35 = await product("xpg-d35-8gb", "XPG Gammix D35 8GB");
  await db.query
    .insertInto("listings")
    .values({
      store_id: store,
      product_id: d35,
      external_id: "1",
      url: "https://alfa.cl/p/1",
      title: "XPG D35",
      category: "ram",
      price_cash: 19_990,
      price_card: 19_990,
      in_stock: 1,
      first_seen_at: NOW,
      last_seen_at: NOW,
      updated_at: NOW,
    })
    .execute();
  catalog = { [DDR4_CL16]: { id: d35, slug: "xpg-d35-8gb", name: "XPG Gammix D35 8GB", price: 19_990 } };
  await alertOn("ana", DDR4_CL16, 20_000);
});

describe("sendFilterAlerts", () => {
  test("avisa cuando el más barato de la búsqueda llega al objetivo y la alerta queda cumplida", async () => {
    expect(await run()).toEqual({ sent: 1, failed: 0, searches: 1, unreachable: 0, monthlyCap: false });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "ana@x.cl", subject: "Tu búsqueda llegó a $19.990: XPG Gammix D35 8GB" });
    expect(sent[0]?.text).toContain("Memoria RAM: DDR4, CL16 o menos");
    expect(sent[0]?.text).toContain("Alfa");
    expect(sent[0]?.text).toContain("/producto/xpg-d35-8gb");
    expect(sent[0]?.text).toContain("/categoria/memorias-ram?spec=casLatency%3A16&spec=type%3Addr4");
    expect(await alerts()).toMatchObject([{ notified_at: NOW, notified_price: 19_990, notified_product_id: d35 }]);
  });

  test("el correo nombra al producto que hoy es el más barato, aunque sea otro", async () => {
    const otro = await product("kingston-fury-8gb", "Kingston Fury Beast 8GB");
    catalog[DDR4_CL16] = { id: otro, slug: "kingston-fury-8gb", name: "Kingston Fury Beast 8GB", price: 18_500 };
    await run();
    expect(sent[0]?.subject).toBe("Tu búsqueda llegó a $18.500: Kingston Fury Beast 8GB");
    expect(await alerts()).toMatchObject([{ notified_price: 18_500, notified_product_id: otro }]);
  });

  test("sobre el objetivo, o sin nada que cumpla, no avisa", async () => {
    catalog[DDR4_CL16] = { id: d35, slug: "xpg-d35-8gb", name: "XPG Gammix D35 8GB", price: 21_000 };
    await run();
    catalog[DDR4_CL16] = null;
    await run();
    expect(sent).toHaveLength(0);
    expect(await alerts()).toMatchObject([{ notified_at: null }]);
  });

  test("no repite el aviso aunque el precio siga abajo", async () => {
    await run();
    await run();
    expect(sent).toHaveLength(1);
    expect(asked).toHaveLength(1);
  });

  test("varias alertas sobre la misma búsqueda son una sola consulta, y cada una se cumple según su objetivo", async () => {
    await user("beto");
    await user("caro");
    await alertOn("beto", DDR4_CL16, 25_000);
    await alertOn("caro", DDR4_CL16, 15_000);
    expect(await run()).toMatchObject({ sent: 2, searches: 1 });
    expect(asked).toEqual([`ram?${DDR4_CL16}`]);
    expect(sent.map((s) => s.to).sort()).toEqual(["ana@x.cl", "beto@x.cl"]);
  });

  test("si el correo no sale, la alerta sigue activa y se reintenta", async () => {
    delivers = false;
    expect(await run()).toMatchObject({ sent: 0, failed: 1 });
    expect(await alerts()).toMatchObject([{ notified_at: null }]);
    delivers = true;
    expect(await run()).toMatchObject({ sent: 1 });
  });

  test("si el catálogo no responde por una búsqueda, esa espera y las demás se revisan", async () => {
    await user("beto");
    await alertOn("beto", "spec=type%3Addr5", 50_000);
    catalog["spec=type%3Addr5"] = { id: d35, slug: "xpg-d35-8gb", name: "XPG Gammix D35 8GB", price: 40_000 };
    catalog[DDR4_CL16] = "down";
    expect(await run()).toMatchObject({ sent: 1, searches: 2, unreachable: 1 });
    expect(sent.map((s) => s.to)).toEqual(["beto@x.cl"]);
    expect(await alerts()).toMatchObject([{ notified_at: null }, { notified_at: NOW }]);
  });

  test("una cuenta eliminada no recibe avisos", async () => {
    await db.query.updateTable("users").set({ deleted_at: NOW }).execute();
    await run();
    expect(sent).toHaveLength(0);
  });

  test("con más búsquedas que el tope por corrida, las horas siguientes revisan las que faltaron", async () => {
    const total = MAX_SEARCHES + 20;
    for (let i = 1; i < total; i++) await alertOn("ana", `minPrice=${i}`, 1000);
    expect(await run("2026-12-27T12:47:00.000Z")).toMatchObject({ searches: MAX_SEARCHES });
    expect(await run("2026-12-27T13:47:00.000Z")).toMatchObject({ searches: MAX_SEARCHES });
    expect(new Set(asked).size).toBe(total);
  });

  test("sin binding al catálogo no hace nada", async () => {
    expect(await sendFilterAlerts(db, NOW, mailer, undefined)).toMatchObject({ sent: 0, searches: 0 });
  });
});

describe("el cupo de correos es uno solo con las alertas de producto", () => {
  test("lo que gastaron las alertas de producto en la corrida se descuenta", async () => {
    expect(await run(NOW, HOURLY_BATCH)).toMatchObject({ sent: 0, searches: 0, monthlyCap: false });
    expect(await run(NOW, HOURLY_BATCH - 1)).toMatchObject({ sent: 1 });
  });

  test("el tope mensual cuenta los avisos de las dos clases, en los dos sentidos", async () => {
    // Avisos ya enviados este mes: la mitad como alertas de producto y la mitad como alertas de búsqueda.
    await d1
      .prepare(
        `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?1)
         INSERT INTO products (slug, name, category, search, created_at, updated_at)
         SELECT 'relleno-' || i, 'Relleno', 'gpu', '', ?2, ?2 FROM n`,
      )
      .bind(MONTHLY_CAP / 2, NOW)
      .run();
    await d1
      .prepare(
        `INSERT INTO price_alerts (user_id, product_id, target_price, created_at, notified_at)
         SELECT 'ana', id, 1000, ?1, '2026-12-05T00:00:00.000Z' FROM products WHERE slug LIKE 'relleno-%'`,
      )
      .bind(NOW)
      .run();
    await d1
      .prepare(
        `INSERT INTO filter_alerts (user_id, category, filters, target_price, created_at, notified_at)
         SELECT 'ana', 'gpu', 'minPrice=' || id, 1000, ?1, '2026-12-06T00:00:00.000Z' FROM products WHERE slug LIKE 'relleno-%'`,
      )
      .bind(NOW)
      .run();
    expect(await run()).toEqual({ sent: 0, failed: 0, searches: 0, unreachable: 0, monthlyCap: true });
    expect(await sendPriceAlerts(db, NOW, mailer)).toEqual({ sent: 0, failed: 0, monthlyCap: true });
    expect(await run("2027-01-01T00:47:00.000Z")).toMatchObject({ sent: 1 });
    expect(await all(db, "filter_alerts")).toHaveLength(MONTHLY_CAP / 2 + 1);
  });
});

describe("cheapestFromServer", () => {
  const item = { id: 7, slug: "xpg-d35-8gb", name: "XPG Gammix D35 8GB", bestPrice: 19_990 };
  const server = (status: number, items: unknown[]) => {
    const urls: string[] = [];
    const fetcher = {
      fetch: async (url: string) => {
        urls.push(url);
        return Response.json({ items }, { status });
      },
    } as unknown as Fetcher;
    return { urls, ask: cheapestFromServer(fetcher) };
  };

  test("pide la búsqueda por precio y devuelve el primero que cumple con el dato conocido", async () => {
    const { urls, ask } = server(200, [{ ...item, specMatch: "match" }]);
    expect(await ask("ram", DDR4_CL16)).toEqual({
      id: 7,
      slug: "xpg-d35-8gb",
      name: "XPG Gammix D35 8GB",
      price: 19_990,
    });
    expect(urls).toEqual([`https://api.framerate.cl/v1/products?category=ram&${DDR4_CL16}&sort=price_asc&pageSize=1`]);
    expect(await server(200, [item]).ask("ram", "")).toMatchObject({ price: 19_990 });
  });

  test("si el primero no tiene el dato, o no hay ninguno, nada cumple", async () => {
    expect(await server(200, [{ ...item, specMatch: "unknown" }]).ask("ram", DDR4_CL16)).toBeNull();
    expect(await server(200, []).ask("ram", DDR4_CL16)).toBeNull();
  });

  test("una respuesta que no es 200 lanza, para que la alerta espere a la corrida siguiente", async () => {
    expect(server(503, []).ask("ram", DDR4_CL16)).rejects.toThrow("503");
  });
});
