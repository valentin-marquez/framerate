import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { createDb } from "../src/client";
import { refreshProductsPriceSummary } from "../src/price-summary";
import { createTestD1, resetD1 } from "../src/testing";

let d1: D1Database;
let dispose: () => Promise<void>;

beforeAll(async () => {
  ({ d1, dispose } = await createTestD1());
});
beforeEach(() => resetD1(d1));
afterAll(() => dispose());

const at = "2026-12-07T12:00:00.000Z";

const store = (id: number) =>
  d1
    .prepare("INSERT INTO stores (id, slug, name, url, domain, created_at) VALUES (?, ?, ?, 'https://x.example', ?, ?)")
    .bind(id, `s${id}`, `S${id}`, `s${id}.example`, at);
const product = (id: number) =>
  d1
    .prepare("INSERT INTO products (id, slug, name, category, created_at, updated_at) VALUES (?, ?, ?, 'cpu', ?, ?)")
    .bind(id, `p${id}`, `P${id}`, at, at);
const listing = (id: number, storeId: number, productId: number, price: number, condition: string) =>
  d1
    .prepare(
      `INSERT INTO listings (id, store_id, external_id, url, title, category, price_cash, price_card, in_stock,
         is_active, product_id, first_seen_at, last_seen_at, updated_at, condition)
       VALUES (?, ?, ?, 'https://x.example', 't', 'cpu', ?, ?, 1, 1, ?, ?, ?, ?, ?)`,
    )
    .bind(id, storeId, String(id), price, price + 10_000, productId, at, at, at, condition);

const summary = async () =>
  (
    await d1
      .prepare("SELECT id, best_price, best_price_card, best_price_condition, offer_count FROM products ORDER BY id")
      .all()
  ).results;

async function seed() {
  await d1.batch([
    store(1),
    store(2),
    store(3),
    // 1: Ryzen 7 8700F, una Tray más barata que la versión en caja. 2: sólo OEM, con una Tray más barata.
    product(1),
    product(2),
    listing(1, 1, 1, 154_970, "tray"),
    listing(2, 2, 1, 234_891, "retail"),
    listing(3, 1, 2, 75_905, "oem"),
    listing(4, 3, 2, 70_000, "tray"),
    listing(5, 2, 2, 80_000, "oem"),
  ]);
}

test("el precio destacado sale de las ofertas retail y, sin ninguna, de las demás con su condición", async () => {
  await seed();
  await refreshProductsPriceSummary(createDb(d1), [1, 2], new Date(at));
  expect(await summary()).toEqual([
    { id: 1, best_price: 234_891, best_price_card: 244_891, best_price_condition: "retail", offer_count: 2 },
    { id: 2, best_price: 70_000, best_price_card: 80_000, best_price_condition: "tray", offer_count: 3 },
  ]);
  const daily = await d1.prepare("SELECT product_id, min_cash FROM product_price_daily ORDER BY product_id").all();
  expect(daily.results).toEqual([
    { product_id: 1, min_cash: 234_891 },
    { product_id: 2, min_cash: 70_000 },
  ]);
});

test("el trigger de tienda desactivada calcula lo mismo que summarySql", async () => {
  await seed();
  await d1.batch([store(4), listing(6, 4, 1, 999_999, "retail"), listing(7, 4, 2, 1, "oem")]);
  await d1.prepare("UPDATE stores SET is_active = 0 WHERE id = 4").run();
  const byTrigger = await summary();
  await refreshProductsPriceSummary(createDb(d1), [1, 2], new Date(at));
  expect(await summary()).toEqual(byTrigger);
});
