import { afterAll, beforeAll, expect, test } from "bun:test";
import { ProductDetailSchema, ProductPageSchema } from "@framerate/contracts";
import type { Db } from "@framerate/database";
import { createTestD1 } from "@framerate/database/testing";
import { createApp } from "@/app";
import type { Env } from "@/env";
import { refreshSummaries, testEnv } from "./helpers";

/** Condición de la oferta (#253): la Tray o la OEM queda en la ficha con su condición, pero no fija precio ni baja. */

let db: Db;
let dispose: () => Promise<void>;
let env: Env;
const app = createApp();
const get = (path: string) => app.request(path, undefined, env);
const list = async (qs: string) => ProductPageSchema.parse(await (await get(`/v1/products?${qs}`)).json());
const detail = async (slug: string) => ProductDetailSchema.parse(await (await get(`/v1/products/${slug}`)).json());

beforeAll(async () => {
  let d1: D1Database;
  ({ d1, db, dispose } = await createTestD1());
  ({ env } = testEnv(d1));
  const at = new Date().toISOString();
  const store = async (slug: string) =>
    (
      await db.query
        .insertInto("stores")
        .values({ slug, name: slug, url: `https://${slug}.cl`, domain: `${slug}.cl`, created_at: at })
        .returning("id")
        .executeTakeFirstOrThrow()
    ).id;
  const [alfa, beta] = [await store("alfa"), await store("beta")];
  const product = async (slug: string, reference: number) =>
    (
      await db.query
        .insertInto("products")
        .values({
          slug,
          name: slug,
          category: "cpu",
          brand: "AMD",
          reference_price: reference,
          created_at: at,
          updated_at: at,
        })
        .returning("id")
        .executeTakeFirstOrThrow()
    ).id;
  const listing = (storeId: number, productId: number, price: number, condition: "retail" | "tray" | "oem") =>
    db.query
      .insertInto("listings")
      .values({
        store_id: storeId,
        product_id: productId,
        external_id: `${productId}-${storeId}`,
        url: `https://x.cl/${productId}-${storeId}`,
        title: `oferta ${condition}`,
        category: "cpu",
        price_cash: price,
        price_card: price + 5_000,
        in_stock: 1,
        first_seen_at: at,
        last_seen_at: at,
        updated_at: at,
        condition,
      })
      .execute();
  // 8700F: la Tray es más barata que el precio habitual, pero la retail no baja. Sólo Tray: el precio es de la Tray.
  const f = await product("ryzen-7-8700f", 240_000);
  await listing(alfa, f, 154_970, "tray");
  await listing(beta, f, 234_891, "retail");
  const solo = await product("ryzen-5-5600x-tray", 200_000);
  await listing(alfa, solo, 149_990, "tray");
  await refreshSummaries(db);
  // El recálculo deja el precio habitual en null con un solo día de historia: se fija después.
  await db.query.updateTable("products").set({ reference_price: 240_000 }).where("id", "=", f).execute();
  await db.query.updateTable("products").set({ reference_price: 200_000 }).where("id", "=", solo).execute();
});
afterAll(() => dispose());

test("la ficha muestra la oferta Tray con su condición, y el precio destacado sale de la retail", async () => {
  const p = await detail("ryzen-7-8700f");
  expect(p.offers.map((o) => [o.priceCash, o.condition])).toEqual([
    [154_970, "tray"],
    [234_891, "retail"],
  ]);
  expect([p.bestPrice, p.bestCardPrice, p.bestPriceCondition, p.referencePrice]).toEqual([
    234_891,
    239_891,
    "retail",
    240_000,
  ]);
});

test("sin ofertas retail el precio es de la Tray, marcado, y sin precio habitual: no es una baja", async () => {
  const p = await detail("ryzen-5-5600x-tray");
  expect([p.bestPrice, p.bestPriceCondition, p.referencePrice]).toEqual([149_990, "tray", null]);
  const page = await list("category=cpu&sort=name");
  expect(page.items.map((i) => [i.slug, i.bestPrice, i.bestPriceCondition, i.referencePrice])).toEqual([
    ["ryzen-5-5600x-tray", 149_990, "tray", null],
    ["ryzen-7-8700f", 234_891, "retail", 240_000],
  ]);
  // 234.891 está 2,1 % bajo 240.000 (no llega al 3 %) y la Tray no cuenta: no hay bajas.
  expect((await list("deals=1")).items).toEqual([]);
  expect((await list("category=cpu&sort=discount")).items.map((i) => i.slug)).toEqual([
    "ryzen-7-8700f",
    "ryzen-5-5600x-tray",
  ]);
});
