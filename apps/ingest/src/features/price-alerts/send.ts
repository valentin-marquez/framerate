import type { Db } from "@framerate/database";
import { sql } from "kysely";
import type { Mailer } from "@/shared/email";

/** Por corrida horaria: lo que no alcanza sale a la hora siguiente y el límite diario de envío no se gasta de una vez. */
export const HOURLY_BATCH = 50;
/** Email Service incluye 3.000 correos al mes; el resto queda para soporte y reclamos. Con esto las alertas no se cobran. */
export const MONTHLY_CAP = 2500;

/**
 * Avisa las alertas cuyo producto llegó al objetivo (#255). El precio que cuenta es `products.best_price`, el mismo que
 * destaca la ficha. La alerta queda cumplida sólo si el correo salió: si falla, sigue activa y se reintenta sola.
 * ponytail: las alertas se toman por id; más de 50 correos que fallen siempre taparían a las demás. Si pasa, saltarlas
 * tras N intentos.
 */
export async function sendPriceAlerts(db: Db, now: string, send?: Mailer) {
  const stats = { sent: 0, failed: 0, monthlyCap: false };
  if (!send) return stats;

  const { n } = await db.query
    .selectFrom("price_alerts")
    .select((eb) => eb.fn.countAll<number>().as("n"))
    .where("notified_at", ">=", now.slice(0, 7))
    .executeTakeFirstOrThrow();
  const room = Math.min(HOURLY_BATCH, MONTHLY_CAP - n);
  if (room <= 0) return { ...stats, monthlyCap: true };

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
    const { rows } = await sql<{ name: string }>`
      SELECT s.name FROM listings l JOIN stores s ON s.id = l.store_id
      WHERE l.product_id = ${alert.product_id} AND l.is_active = 1 AND l.visible = 1 AND l.in_stock = 1
        AND l.price_cash = ${price}
        AND l.id NOT IN (SELECT listing_id FROM match_reviews WHERE status = 'pending')
      ORDER BY l.condition <> 'retail' LIMIT 1`.execute(db.query);
    const messageId = await send(alert.email, (t) =>
      t.priceAlertEmail({
        productName: alert.name,
        productSlug: alert.slug,
        price,
        targetPrice: alert.target_price,
        storeName: rows[0]?.name ?? null,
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
