import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { Db } from "@framerate/database";
import { all, createTestD1, resetD1 } from "@framerate/database/testing";
import { crawlCategory } from "@/features/ingestion/crawl-category";
import type { RawOffer } from "@/features/ingestion/domain/normalize";
import {
  closeStuckRuns,
  deactivateStale,
  ensureStore,
  purgeDeletedAccountTickets,
  purgeQuarantine,
  startRun,
} from "@/features/ingestion/ingestion.repository";
import { HttpError } from "@/features/ingestion/stores/http";
import { fakeStore, offer, steppingClock, testDeps } from "./helpers";

/**
 * Corrida completa contra D1 real: tienda → normalización → oferta → historial de precios. El vínculo a producto ya
 * no ocurre aquí (#156): la oferta queda `pending` para `framerate-normalize`.
 */

let d1: D1Database;
let dispose: () => Promise<void>;

beforeAll(async () => {
  ({ d1, dispose } = await createTestD1());
});
afterAll(() => dispose());
beforeEach(() => resetD1(d1));

const GPU_A = { category: "gpu" as const, title: "ASUS Dual RTX 4070 SUPER OC 12GB", priceCash: 650_000 };

describe("ingesta", () => {
  test("primera corrida crea ofertas pendientes y un punto de precio por oferta, sin productos", async () => {
    const clock = steppingClock();
    const deps = testDeps(d1, clock);
    const tienda = fakeStore("alfa", { gpu: ["gpu"] });
    tienda.setOffers([
      offer("alfa", "1", { ...GPU_A, mpn: "DUAL-RTX4070S-O12G" }),
      offer("alfa", "2", { category: "gpu", title: "MSI RTX 4060 Ventus 2X 8GB", priceCash: 320_000 }),
      offer("alfa", "3", { category: "gpu", title: "Soporte anti-sag para GPU", priceCash: 15_000 }),
    ]);

    const result = await crawlCategory(deps, tienda.store, "gpu");

    expect(result.status).toBe("succeeded");
    expect(result.stats).toMatchObject({ seen: 3, valid: 2, quarantined: 1, created: 2, enqueued: 2 });
    expect(await all(deps.db, "products")).toHaveLength(0);
    expect(await all(deps.db, "price_points")).toHaveLength(2);
    expect(deps.sent.map((m) => m.reason)).toEqual(["new", "new"]);
    const [q] = await all(deps.db, "quarantine");
    expect(q?.reason).toBe("category:other_product");
  });

  test("segunda corrida: sólo registra precio si cambió y desactiva lo que desapareció", async () => {
    const clock = steppingClock();
    const deps = testDeps(d1, clock);
    const tienda = fakeStore("alfa", { gpu: ["gpu"] });
    const second = offer("alfa", "2", { category: "gpu", title: "MSI RTX 4060 Ventus 2X 8GB", priceCash: 320_000 });
    const third = offer("alfa", "3", { category: "gpu", title: "Gigabyte RTX 4060 Eagle OC 8GB", priceCash: 330_000 });
    tienda.setOffers([offer("alfa", "1", GPU_A), second, third]);
    await crawlCategory(deps, tienda.store, "gpu");

    clock.advance(6 * 3600_000);
    tienda.setOffers([offer("alfa", "1", { ...GPU_A, priceCash: 629_990 }), second]);
    const result = await crawlCategory(deps, tienda.store, "gpu");

    expect(result.stats).toMatchObject({ valid: 2, updated: 2, priceChanges: 1, deactivated: 1 });
    expect(await all(deps.db, "price_points")).toHaveLength(4);
    const gone = await all(deps.db, "listings").then((r) => r.find((l) => l.external_id === "3"));
    expect(gone?.is_active).toBe(0);
  });

  test("guardia de salud: una corrida incompleta no vacía el catálogo de la tienda", async () => {
    const clock = steppingClock();
    const deps = testDeps(d1, clock);
    const tienda = fakeStore("alfa", { cpu: ["cpu"] });
    const models = ["5600", "5600X", "7600", "7600X", "7800X3D", "9700X"];
    tienda.setOffers(
      models.map((m, i) =>
        offer("alfa", String(i), { category: "cpu", title: `AMD Ryzen 5 ${m}`, priceCash: 150_000 }),
      ),
    );
    await crawlCategory(deps, tienda.store, "cpu");

    tienda.setOffers([offer("alfa", "0", { category: "cpu", title: "AMD Ryzen 5 5600", priceCash: 150_000 })]);
    const partial = await crawlCategory(deps, tienda.store, "cpu");
    expect(partial.stats.deactivationSkipped).toBe(true);
    expect(partial.stats.deactivated).toBe(0);

    tienda.setOffers([]);
    const empty = await crawlCategory(deps, tienda.store, "cpu");
    expect(empty.status).toBe("failed");
    const active = await all(deps.db, "listings").then((r) => r.filter((l) => l.is_active === 1));
    expect(active).toHaveLength(models.length);

    // La tienda se queda sin la categoría: lo que queda ya estaba agotado, no es un sitio roto (tytgamer, dic. 2026).
    await deps.db.query.updateTable("listings").set({ in_stock: 0 }).execute();
    const sinStock = await crawlCategory(deps, tienda.store, "cpu");
    expect(sinStock.status).toBe("succeeded");
  });

  test("guardia de salud: lo que la tienda borró (ficha en 404) se desactiva aunque la categoría quede vacía", async () => {
    const clock = steppingClock();
    const deps = testDeps(d1, clock);
    const tienda = fakeStore("alfa", { hdd: ["hdd"] });
    const hdds = ["16TB", "20TB"].map((c, i) =>
      offer("alfa", String(i), { category: "hdd", title: `HDD WD Ultrastar DC H555 ${c} 7200RPM`, priceCash: 900_000 }),
    );
    tienda.setOffers(hdds);
    await crawlCategory(deps, tienda.store, "hdd");

    // Cintegral, dic. 2026: quedan sólo SSD mal categorizados (cuarentena) y una de las dos fichas ya no existe.
    const ssd = offer("alfa", "9", {
      category: "hdd",
      title: "SSD M.2 2280 PCIe4 NVMe 1000GB KINGSTON NV3",
      priceCash: 1,
    });
    tienda.setOffers([ssd]);
    const context = deps.createContext("x");
    const http = (url: string) =>
      url.endsWith("/p/0") ? Promise.reject(new HttpError(url, 404)) : Promise.reject(new HttpError(url, 403));
    deps.createContext = () => ({ ...context, http: { get: http, post: http } });
    const blocked = await crawlCategory(deps, tienda.store, "hdd");
    expect(blocked.status).toBe("failed");
    expect(blocked.stats.deactivated).toBe(1);

    deps.createContext = () => ({
      ...context,
      http: { get: (u) => Promise.reject(new HttpError(u, 404)), post: http },
    });
    const cleared = await crawlCategory(deps, tienda.store, "hdd");
    expect(cleared.status).toBe("succeeded");
    const active = await all(deps.db, "listings").then((r) => r.filter((l) => l.is_active === 1));
    expect(active).toHaveLength(0);
  });

  test("guardia de salud: lo agotado que la tienda saca del listado se desactiva si su ficha lo confirma", async () => {
    const deps = testDeps(d1, steppingClock());
    const tienda = fakeStore("alfa", { gpu: ["gpu"] });
    const placa = offer("alfa", "1", GPU_A);
    tienda.setOffers([placa]);
    await crawlCategory(deps, tienda.store, "gpu");
    tienda.setOffers([]);
    const ficha = (patch: Partial<RawOffer>) => {
      tienda.store.adapter.refreshOffers = async function* () {
        yield { ...placa, category: "gpu", ...patch } as RawOffer;
      };
      return crawlCategory(deps, tienda.store, "gpu");
    };

    expect((await ficha({ inStock: true })).status).toBe("failed");
    // Una ficha rota (sin precio) no prueba que se haya agotado.
    expect((await ficha({ inStock: false, priceCash: 0 })).status).toBe("failed");
    expect(await ficha({ inStock: false })).toMatchObject({ status: "succeeded", stats: { deactivated: 1 } });
  });

  test("una tienda que falla deja la corrida marcada como fallida", async () => {
    const deps = testDeps(d1, steppingClock());
    const tienda = fakeStore("alfa", { gpu: ["gpu"] });
    tienda.fail(new Error("HTTP 503"));
    const result = await crawlCategory(deps, tienda.store, "gpu");
    expect(result).toMatchObject({ status: "failed", error: "HTTP 503" });
  });
});

describe("cuarentena", () => {
  test("se purga lo de más de 14 días; un rechazo que persiste vuelve a registrarse en la siguiente corrida", async () => {
    const clock = steppingClock();
    const deps = testDeps(d1, clock);
    const tienda = fakeStore("alfa", { gpu: ["gpu"] });
    tienda.setOffers([offer("alfa", "1", { category: "gpu", title: "Soporte anti-sag para GPU", priceCash: 15_000 })]);
    await crawlCategory(deps, tienda.store, "gpu");
    clock.advance(15 * 86_400_000);
    // Mismo rechazo, mismo hash: no se repite la fila.
    await crawlCategory(deps, tienda.store, "gpu");

    expect(await purgeQuarantine(deps.db, clock())).toBe(1);
    expect(await all(deps.db, "quarantine")).toHaveLength(0);
    await crawlCategory(deps, tienda.store, "gpu");
    expect(await all(deps.db, "quarantine")).toHaveLength(1);
  });

  test("no purga el motivo de una oferta que sigue failed: es lo que explica por qué no se publica", async () => {
    const clock = steppingClock();
    const deps = testDeps(d1, clock);
    const tienda = fakeStore("alfa", { gpu: ["gpu"] });
    tienda.setOffers([offer("alfa", "1", GPU_A)]);
    await crawlCategory(deps, tienda.store, "gpu");
    const [run] = await all(deps.db, "crawl_runs");
    const listing = await deps.db.query.selectFrom("listings").selectAll().executeTakeFirstOrThrow();
    await deps.db.query.updateTable("listings").set({ norm_status: "failed" }).execute();
    await deps.db.query
      .insertInto("quarantine")
      .values({
        run_id: String(run?.id),
        store_id: listing.store_id,
        external_id: listing.external_id,
        reason: "category:other",
        payload: "{}",
        norm_hash: listing.norm_hash,
        created_at: clock().toISOString(),
      })
      .execute();
    clock.advance(15 * 86_400_000);

    expect(await purgeQuarantine(deps.db, clock())).toBe(0);
    await deps.db.query.updateTable("listings").set({ norm_status: "pending" }).execute();
    expect(await purgeQuarantine(deps.db, clock())).toBe(1);
  });
});

describe("tickets de soporte de cuentas dadas de baja", () => {
  const NOW = new Date("2026-10-19T12:00:00.000Z");
  const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

  async function ticket(db: Db, handle: string, deletedDaysAgo: number | null, withAccount = true) {
    const at = daysAgo(1);
    if (withAccount) {
      await db.query
        .insertInto("users")
        .values({
          id: handle,
          email: `${handle}@example.com`,
          username: handle,
          display_name: handle,
          created_at: at,
          updated_at: at,
          deleted_at: deletedDaysAgo === null ? null : daysAgo(deletedDaysAgo),
        })
        .execute();
    }
    const row = await db.query
      .insertInto("support_tickets")
      .values({
        public_id: `T-${handle}`,
        user_id: withAccount ? handle : null,
        email: `${handle}@example.com`,
        category: "data_request",
        subject: `Quiero mis datos ${handle}`,
        source: withAccount ? "web" : "email",
        created_at: at,
        updated_at: at,
        last_message_at: at,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    await db.query
      .insertInto("support_messages")
      .values({ ticket_id: row.id, author_role: "user", body: `Mi RUT es ${handle}`, created_at: at })
      .execute();
    return row.id;
  }

  test("pasados 12 meses de la baja se borran los mensajes y se anonimizan correo y asunto; el resto queda igual", async () => {
    const { db } = testDeps(d1, steppingClock());
    const vencido = await ticket(db, "vencida", 366);
    await ticket(db, "reciente", 364);
    await ticket(db, "activa", null);
    await ticket(db, "anonimo", null, false);

    expect(await purgeDeletedAccountTickets(db, NOW)).toBe(1);

    const tickets = await all(db, "support_tickets");
    const purged = tickets.find((t) => t.id === vencido);
    expect(purged).toMatchObject({
      user_id: "vencida",
      email: `eliminado+ticket${vencido}@framerate.invalid`,
      subject: "Ticket eliminado",
      category: "data_request",
      status: "open",
    });
    expect(tickets.filter((t) => t.id !== vencido).map((t) => t.email)).toEqual([
      "reciente@example.com",
      "activa@example.com",
      "anonimo@example.com",
    ]);
    const messages = await all(db, "support_messages");
    expect(messages.map((m) => m.body)).toEqual(["Mi RUT es reciente", "Mi RUT es activa", "Mi RUT es anonimo"]);
  });

  test("una segunda pasada no vuelve a tocar lo ya purgado", async () => {
    const { db } = testDeps(d1, steppingClock());
    await ticket(db, "vencida", 400);

    expect(await purgeDeletedAccountTickets(db, NOW)).toBe(1);
    expect(await purgeDeletedAccountTickets(db, NOW)).toBe(0);
  });
});

describe("corridas sin cierre", () => {
  test("el Cron marca failed las running pasado el umbral; no toca las recientes ni las cerradas", async () => {
    const deps = testDeps(d1, steppingClock());
    const now = new Date("2026-10-17T06:17:00.000Z");
    const { id: storeId } = await ensureStore(
      deps.db,
      { slug: "alfa", name: "Alfa", url: "https://alfa.example" },
      now.toISOString(),
    );
    await startRun(deps.db, { id: "vieja", storeId, category: "gpu", now: "2026-10-17T00:19:00.000Z" });
    await startRun(deps.db, { id: "reciente", storeId, category: "cpu", now: "2026-10-17T06:10:00.000Z" });

    expect(await closeStuckRuns(deps.db, now)).toBe(1);
    const runs = Object.fromEntries((await all(deps.db, "crawl_runs")).map((r) => [r.id, r]));
    expect(runs.vieja).toMatchObject({ status: "failed", finished_at: now.toISOString() });
    expect(runs.reciente).toMatchObject({ status: "running", finished_at: null });
    expect(await closeStuckRuns(deps.db, now)).toBe(0);
  });
});

describe("datos de origen para la huella", () => {
  test("la oferta conserva el título crudo y todas las fotos", async () => {
    const deps = testDeps(d1, steppingClock());
    const tienda = fakeStore("alfa", { gpu: ["gpu"] });
    const raw = "Nvidia RTX 3050 | MSI Ventus 2X | 6GB GDDR6";
    const images = ["https://alfa.example/1.jpg", "https://alfa.example/2.jpg"];
    tienda.setOffers([offer("alfa", "1", { category: "gpu", title: raw, priceCash: 250_000, imageUrls: images })]);
    await crawlCategory(deps, tienda.store, "gpu");

    const [listing] = await all(deps.db, "listings");
    expect(listing).toMatchObject({ title: "Nvidia RTX 3050 MSI Ventus 2X 6GB GDDR6", raw_title: raw });
    expect(listing?.image_url).toBe(images[0]);
    expect(JSON.parse(listing?.image_urls ?? "[]")).toEqual(images);
  });
});

describe("ofertas que nadie ve", () => {
  const HOUR = 3_600_000;
  const gpus = (slug: string, n: number) =>
    Array.from({ length: n }, (_, i) =>
      offer(slug, String(i), { category: "gpu", title: `MSI RTX 40${60 + i} Ventus 2X 8GB`, priceCash: 300_000 + i }),
    );

  test("una tienda que dejó de responder se apaga a las 48 h y vuelve sola con la siguiente corrida", async () => {
    const clock = steppingClock();
    const deps = testDeps(d1, clock);
    const caida = fakeStore("caida", { gpu: ["gpu"] });
    const sana = fakeStore("sana", { gpu: ["gpu"] });
    caida.setOffers(gpus("caida", 2));
    sana.setOffers(gpus("sana", 8));
    await crawlCategory(deps, caida.store, "gpu");
    // Vinculadas, como las dejaría `framerate-link`: lo que se apaga tiene que devolver sus productos.
    for (const l of await all(deps.db, "listings")) {
      const at = clock().toISOString();
      const { id } = await deps.db.query
        .insertInto("products")
        .values({ slug: `p-${l.id}`, name: l.title, category: "gpu", created_at: at, updated_at: at })
        .returning("id")
        .executeTakeFirstOrThrow();
      await deps.db.query.updateTable("listings").set({ product_id: id }).where("id", "=", l.id).execute();
    }
    clock.advance(49 * HOUR);
    await crawlCategory(deps, sana.store, "gpu");

    const result = await deactivateStale(deps.db, clock());
    expect(result).toMatchObject({ deactivated: 2, skipped: false });
    expect(result.productIds).toHaveLength(2);
    const active = (await all(deps.db, "listings")).filter((l) => l.is_active === 1);
    expect(active).toHaveLength(8);

    await crawlCategory(deps, caida.store, "gpu");
    expect((await all(deps.db, "listings")).filter((l) => l.is_active === 1)).toHaveLength(10);
  });

  test("si lo viejo pasa del 30 % es una caída nuestra: no apaga nada", async () => {
    const clock = steppingClock();
    const deps = testDeps(d1, clock);
    const tienda = fakeStore("alfa", { gpu: ["gpu"] });
    tienda.setOffers(gpus("alfa", 3));
    await crawlCategory(deps, tienda.store, "gpu");
    clock.advance(49 * HOUR);
    expect(await deactivateStale(deps.db, clock())).toMatchObject({ deactivated: 0, skipped: true });
  });
});
