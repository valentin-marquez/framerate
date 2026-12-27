import { MAX_ACTIVE_PRICE_ALERTS, type PriceAlert, PriceAlertRequestSchema } from "@framerate/contracts";
import { Hono } from "hono";
import type { AppEnv } from "@/app";
import { productImageUrl } from "@/features/catalog/catalog.queries";
import { currentUser } from "@/features/identity/middleware";
import { AppError } from "@/shared/http/errors";

const productId = (raw: string) => {
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) throw new AppError(404, "product_not_found", "Producto no encontrado");
  return id;
};

/** `/v1/me/price-alerts` (#255): la clave es el producto, así nadie puede nombrar la alerta de otra cuenta. */
export const priceAlertRoutes = new Hono<AppEnv>()
  .get("/", async (c) => {
    const rows = await c.var.db.query
      .selectFrom("price_alerts as a")
      .innerJoin("products as p", "p.id", "a.product_id")
      .select([
        "p.id",
        "p.slug",
        "p.name",
        "p.best_price",
        "p.image_url",
        "p.image_key",
        "p.image_blocked",
        "p.image_checked_at",
        "a.target_price",
        "a.created_at",
        "a.notified_at",
        "a.notified_price",
      ])
      .where("a.user_id", "=", currentUser(c).id)
      .orderBy("a.created_at", "desc")
      .execute();
    const alerts: PriceAlert[] = rows.map((r) => ({
      product: {
        id: r.id,
        slug: r.slug,
        name: r.name,
        imageUrl: productImageUrl(r, c.env.ASSETS_BASE_URL),
        bestPrice: r.best_price,
      },
      targetPrice: r.target_price,
      createdAt: r.created_at,
      notifiedAt: r.notified_at,
      notifiedPrice: r.notified_price,
    }));
    return c.json({ alerts });
  })
  .put("/:productId", async (c) => {
    const id = productId(c.req.param("productId"));
    const { targetPrice } = PriceAlertRequestSchema.parse(await c.req.json().catch(() => ({})));
    const userId = currentUser(c).id;
    const db = c.var.db.query;
    const product = await db
      .selectFrom("products")
      .select("best_price")
      .where("id", "=", id)
      .where("published_at", "is not", null)
      .executeTakeFirst();
    if (!product) throw new AppError(404, "product_not_found", "Producto no encontrado");
    if (product.best_price !== null && targetPrice >= product.best_price) {
      throw new AppError(400, "target_not_below_price", "El precio objetivo debe ser menor que el precio de hoy");
    }
    const { active } = await db
      .selectFrom("price_alerts")
      .select((eb) => eb.fn.countAll<number>().as("active"))
      .where("user_id", "=", userId)
      .where("notified_at", "is", null)
      .where("product_id", "!=", id)
      .executeTakeFirstOrThrow();
    if (active >= MAX_ACTIVE_PRICE_ALERTS) {
      throw new AppError(
        409,
        "price_alert_limit",
        `Puedes tener hasta ${MAX_ACTIVE_PRICE_ALERTS} alertas activas. Borra una para crear otra.`,
      );
    }
    // Reactivar es volver a crear: el objetivo nuevo deja la alerta activa otra vez.
    const row = {
      target_price: targetPrice,
      created_at: new Date().toISOString(),
      notified_at: null,
      notified_price: null,
    };
    await db
      .insertInto("price_alerts")
      .values({ user_id: userId, product_id: id, ...row })
      .onConflict((oc) => oc.columns(["user_id", "product_id"]).doUpdateSet(row))
      .execute();
    return c.json({ targetPrice });
  })
  .delete("/:productId", async (c) => {
    const result = await c.var.db.query
      .deleteFrom("price_alerts")
      .where("user_id", "=", currentUser(c).id)
      .where("product_id", "=", productId(c.req.param("productId")))
      .executeTakeFirst();
    if (!result.numDeletedRows)
      throw new AppError(404, "price_alert_not_found", "No tienes una alerta en ese producto");
    return c.body(null, 204);
  });
