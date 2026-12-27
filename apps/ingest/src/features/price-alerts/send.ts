import { type Category, filterAlertLabel, filterAlertPath, type ProductPage } from "@framerate/contracts";
import type { Db } from "@framerate/database";
import { sql } from "kysely";
import type { Mailer } from "@/shared/email";

/** Por corrida horaria: lo que no alcanza sale a la hora siguiente y el límite diario de envío no se gasta de una vez. */
export const HOURLY_BATCH = 50;
/** Email Service incluye 3.000 correos al mes; el resto queda para soporte y reclamos. Con esto las alertas no se cobran. */
export const MONTHLY_CAP = 2500;
/** Búsquedas distintas que se le consultan al catálogo por corrida (#257): cada una es una consulta con filtros. */
export const MAX_SEARCHES = 50;

/** Cupo de correos de esta corrida: el tope mensual cuenta las alertas de producto y las de búsqueda juntas. */
async function budget(db: Db, now: string, used = 0) {
  const month = now.slice(0, 7);
  const { rows } = await sql<{ n: number }>`
    SELECT (SELECT count(*) FROM price_alerts WHERE notified_at >= ${month})
         + (SELECT count(*) FROM filter_alerts WHERE notified_at >= ${month}) AS n`.execute(db.query);
  const monthly = MONTHLY_CAP - (rows[0]?.n ?? 0);
  return { room: Math.min(HOURLY_BATCH - used, monthly), monthlyCap: monthly <= 0 };
}

/** La tienda de la oferta que fija ese precio; null si ya no se puede leer. */
async function storeAt(db: Db, productId: number, price: number) {
  const { rows } = await sql<{ name: string }>`
    SELECT s.name FROM listings l JOIN stores s ON s.id = l.store_id
    WHERE l.product_id = ${productId} AND l.is_active = 1 AND l.visible = 1 AND l.in_stock = 1
      AND l.price_cash = ${price}
      AND l.id NOT IN (SELECT listing_id FROM match_reviews WHERE status = 'pending')
    ORDER BY l.condition <> 'retail' LIMIT 1`.execute(db.query);
  return rows[0]?.name ?? null;
}

/**
 * Avisa las alertas cuyo producto llegó al objetivo (#255). El precio que cuenta es `products.best_price`, el mismo que
 * destaca la ficha. La alerta queda cumplida sólo si el correo salió: si falla, sigue activa y se reintenta sola.
 * ponytail: las alertas se toman por id; más de 50 correos que fallen siempre taparían a las demás. Si pasa, saltarlas
 * tras N intentos.
 */
export async function sendPriceAlerts(db: Db, now: string, send?: Mailer) {
  const stats = { sent: 0, failed: 0, monthlyCap: false };
  if (!send) return stats;

  const { room, monthlyCap } = await budget(db, now);
  if (room <= 0) return { ...stats, monthlyCap };

  const due = await db.query
    .selectFrom("price_alerts as a")
    .innerJoin("products as p", "p.id", "a.product_id")
    .innerJoin("users as u", "u.id", "a.user_id")
    .select(["a.id", "a.target_price", "a.product_id", "u.email", "p.name", "p.slug", "p.best_price"])
    .where("a.notified_at", "is", null)
    .where("u.deleted_at", "is", null)
    .where("p.best_price", "is not", null)
    .whereRef("p.best_price", "<=", "a.target_price")
    .orderBy("a.id")
    .limit(room)
    .execute();

  for (const alert of due) {
    const price = alert.best_price as number;
    const storeName = await storeAt(db, alert.product_id, price);
    const messageId = await send(alert.email, (t) =>
      t.priceAlertEmail({
        productName: alert.name,
        productSlug: alert.slug,
        price,
        targetPrice: alert.target_price,
        storeName,
      }),
    );
    if (!messageId) {
      stats.failed++;
      continue;
    }
    await db.query
      .updateTable("price_alerts")
      .set({ notified_at: now, notified_price: price })
      .where("id", "=", alert.id)
      .execute();
    stats.sent++;
  }
  return stats;
}

/** El producto con stock más barato que cumple una búsqueda con el dato conocido, o null si no hay. Lanza si el catálogo no responde. */
export type CheapestOf = (
  category: string,
  filters: string,
) => Promise<{ id: number; slug: string; name: string; price: number } | null>;

/**
 * El catálogo vive en server: se le pregunta por binding de servicio con la misma consulta que ve quien filtra la
 * categoría (por precio, los "unknown" van al final: si el primero lo es, ninguno cumple con certeza).
 */
export const cheapestFromServer =
  (server: Fetcher): CheapestOf =>
  async (category, filters) => {
    const query = `category=${encodeURIComponent(category)}${filters && `&${filters}`}&sort=price_asc&pageSize=1`;
    const res = await server.fetch(`https://api.framerate.cl/v1/products?${query}`);
    if (!res.ok) throw new Error(`catálogo respondió ${res.status}`);
    const [first] = ((await res.json()) as ProductPage).items;
    if (!first || first.specMatch === "unknown" || first.bestPrice === null) return null;
    return { id: first.id, slug: first.slug, name: first.name, price: first.bestPrice };
  };

/**
 * Avisa las alertas de búsqueda (#257) cuyo producto más barato llegó al objetivo. Una consulta al catálogo por búsqueda
 * distinta, no por alerta. `used` es lo que ya gastaron las alertas de producto en esta corrida: comparten el cupo.
 * Con más de `MAX_SEARCHES` distintas van primero las que llevan más tiempo sin revisarse (`checked_at`): ninguna
 * queda sin turno por culpa de alertas más antiguas, sólo se revisa menos seguido.
 */
export async function sendFilterAlerts(db: Db, now: string, send?: Mailer, cheapestOf?: CheapestOf, used = 0) {
  const stats = { sent: 0, failed: 0, searches: 0, unreachable: 0, monthlyCap: false };
  if (!send || !cheapestOf) return stats;

  let { room, monthlyCap } = await budget(db, now, used);
  if (room <= 0) return { ...stats, monthlyCap };

  const searches = await db.query
    .selectFrom("filter_alerts as a")
    .innerJoin("users as u", "u.id", "a.user_id")
    .select(["a.category", "a.filters"])
    .where("a.notified_at", "is", null)
    .where("u.deleted_at", "is", null)
    .groupBy(["a.category", "a.filters"])
    // Las nunca revisadas (NULL) ordenan primero en SQLite.
    .orderBy((eb) => eb.fn.min("a.checked_at"))
    .orderBy((eb) => eb.fn.min("a.id"))
    .limit(MAX_SEARCHES)
    .execute();

  for (const search of searches) {
    if (room <= 0) break;
    stats.searches++;
    // Se marca antes de preguntar: una búsqueda que hace fallar al catálogo también cede su turno.
    await db.query
      .updateTable("filter_alerts")
      .set({ checked_at: now })
      .where("notified_at", "is", null)
      .where("category", "=", search.category)
      .where("filters", "=", search.filters)
      .execute();
    let cheapest: Awaited<ReturnType<CheapestOf>>;
    try {
      cheapest = await cheapestOf(search.category, search.filters);
    } catch {
      stats.unreachable++;
      continue;
    }
    if (!cheapest) continue;
    const found = cheapest;

    const due = await db.query
      .selectFrom("filter_alerts as a")
      .innerJoin("users as u", "u.id", "a.user_id")
      .select(["a.id", "a.target_price", "u.email"])
      .where("a.notified_at", "is", null)
      .where("a.category", "=", search.category)
      .where("a.filters", "=", search.filters)
      .where("a.target_price", ">=", found.price)
      .where("u.deleted_at", "is", null)
      .orderBy("a.id")
      .limit(room)
      .execute();
    if (due.length === 0) continue;

    const storeName = await storeAt(db, found.id, found.price);
    const category = search.category as Category;
    for (const alert of due) {
      const messageId = await send(alert.email, (t) =>
        t.filterAlertEmail({
          searchLabel: filterAlertLabel(category, search.filters),
          searchPath: filterAlertPath(category, search.filters),
          productName: found.name,
          productSlug: found.slug,
          price: found.price,
          targetPrice: alert.target_price,
          storeName,
        }),
      );
      if (!messageId) {
        stats.failed++;
        continue;
      }
      await db.query
        .updateTable("filter_alerts")
        .set({ notified_at: now, notified_price: found.price, notified_product_id: found.id })
        .where("id", "=", alert.id)
        .execute();
      stats.sent++;
      room--;
    }
  }
  return stats;
}
