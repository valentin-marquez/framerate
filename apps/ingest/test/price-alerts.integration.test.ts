import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { type Db, refreshProductsPriceSummary } from "@framerate/database";
import { all, createTestD1, resetD1 } from "@framerate/database/testing";
import { priceAlertEmail } from "@framerate/emails";
import { MONTHLY_CAP, sendPriceAlerts } from "@/features/price-alerts/send";
import type { Mailer } from "@/shared/email";

let d1: D1Database;
let db: Db;
let dispose: () => Promise<void>;

beforeAll(async () => {
  ({ d1, db, dispose } = await createTestD1());
});
afterAll(() => dispose());

const NOW = "2026-12-27T12:00:00.000Z";
let product: number;
let store: number;
let sent: Array<{ to: string; subject: string }>;
let delivers: boolean;
const mailer: Mailer = async (to, build) => {
  if (!delivers) return null;
  const templates = { priceAlertEmail } as unknown as Parameters<typeof build>[0];
  sent.push({ to, subject: build(templates).subject });
  return "msg-1";
};

beforeEach(async () => {
  await resetD1(d1);
  sent = [];
  delivers = true;
  await db.query
    .insertInto("users")
    .values({ id: "u1", email: "ana@x.cl", username: "ana", display_name: "Ana", created_at: NOW, updated_at: NOW })
    .execute();
  store = (
    await db.query
      .insertInto("stores")
      .values({ slug: "alfa", name: "Alfa", url: "https://alfa.cl", domain: "alfa.cl", created_at: NOW })
      .returning("id")
      .executeTakeFirstOrThrow()
  ).id;
  product = (
    await db.query
      .insertInto("products")
      .values({ slug: "rtx-5070", name: "RTX 5070", category: "gpu", created_at: NOW, updated_at: NOW })
      .returning("id")
      .executeTakeFirstOrThrow()
  ).id;
  await db.query
    .insertInto("price_alerts")
    .values({ user_id: "u1", product_id: product, target_price: 600_000, created_at: NOW })
    .execute();
});

/** Deja el producto con estas ofertas y recalcula su precio destacado, como una corrida. */
async function offers(...list: Array<{ price: number; stock?: 0 | 1; condition?: "retail" | "tray" }>) {
  await db.query.deleteFrom("listings").execute();
  for (const [i, o] of list.entries()) {
    await db.query
      .insertInto("listings")
      .values({
        store_id: store,
        product_id: product,
        external_id: String(i),
        url: `https://alfa.cl/p/${i}`,
        title: "RTX 5070",
        category: "gpu",
        price_cash: o.price,
        price_card: o.price,
        in_stock: o.stock ?? 1,
        condition: o.condition ?? "retail",
        first_seen_at: NOW,
        last_seen_at: NOW,
        updated_at: NOW,
      })
      .execute();
  }
  await refreshProductsPriceSummary(db, [product], new Date(NOW));
}
const alert = async () => (await all(db, "price_alerts"))[0];

describe("sendPriceAlerts", () => {
  test("avisa cuando el precio llega al objetivo y la alerta queda cumplida", async () => {
    await offers({ price: 589_990 });
    expect(await sendPriceAlerts(db, NOW, mailer)).toEqual({ sent: 1, failed: 0, monthlyCap: false });
    expect(sent).toEqual([{ to: "ana@x.cl", subject: "Bajó a $589.990: RTX 5070" }]);
    expect(await alert()).toMatchObject({ notified_at: NOW, notified_price: 589_990 });
  });

  test("no repite el aviso aunque el precio siga abajo", async () => {
    await offers({ price: 589_990 });
    await sendPriceAlerts(db, NOW, mailer);
    await sendPriceAlerts(db, NOW, mailer);
    expect(sent).toHaveLength(1);
  });

  test("con el precio sobre el objetivo, o sin stock, no avisa", async () => {
    await offers({ price: 610_000 });
    await sendPriceAlerts(db, NOW, mailer);
    await offers({ price: 589_990, stock: 0 });
    await sendPriceAlerts(db, NOW, mailer);
    expect(sent).toHaveLength(0);
    expect(await alert()).toMatchObject({ notified_at: null });
  });

  test("una Tray más barata no avisa si hay una oferta normal con stock", async () => {
    await offers({ price: 650_000 }, { price: 590_000, condition: "tray" });
    await sendPriceAlerts(db, NOW, mailer);
    expect(sent).toHaveLength(0);
  });

  test("avisa cuando vuelve el stock bajo el objetivo", async () => {
    await offers({ price: 595_000, stock: 0 });
    await sendPriceAlerts(db, NOW, mailer);
    await offers({ price: 595_000 });
    await sendPriceAlerts(db, NOW, mailer);
    expect(sent).toHaveLength(1);
  });

  test("si el correo no sale, la alerta sigue activa y se reintenta", async () => {
    await offers({ price: 589_990 });
    delivers = false;
    expect(await sendPriceAlerts(db, NOW, mailer)).toMatchObject({ sent: 0, failed: 1 });
    expect(await alert()).toMatchObject({ notified_at: null });
    delivers = true;
    expect(await sendPriceAlerts(db, NOW, mailer)).toMatchObject({ sent: 1 });
  });

  test("una cuenta eliminada no recibe avisos", async () => {
    await offers({ price: 589_990 });
    await db.query.updateTable("users").set({ deleted_at: NOW }).execute();
    await sendPriceAlerts(db, NOW, mailer);
    expect(sent).toHaveLength(0);
  });

  test("con el tope mensual alcanzado no envía más hasta el mes siguiente", async () => {
    await offers({ price: 589_990 });
    // Los avisos ya enviados este mes, como alertas cumplidas de otros productos.
    await d1
      .prepare(
        `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?1)
         INSERT INTO products (slug, name, category, search, created_at, updated_at)
         SELECT 'relleno-' || i, 'Relleno', 'gpu', '', ?2, ?2 FROM n`,
      )
      .bind(MONTHLY_CAP, NOW)
      .run();
    await d1
      .prepare(
        `INSERT INTO price_alerts (user_id, product_id, target_price, created_at, notified_at)
         SELECT 'u1', id, 1000, ?1, '2026-12-05T00:00:00.000Z' FROM products WHERE slug LIKE 'relleno-%'`,
      )
      .bind(NOW)
      .run();
    expect(await sendPriceAlerts(db, NOW, mailer)).toEqual({ sent: 0, failed: 0, monthlyCap: true });
    expect(await sendPriceAlerts(db, "2027-01-01T00:47:00.000Z", mailer)).toMatchObject({ sent: 1 });
  });
});
