import {
  type Category,
  canonicalFilters,
  type FilterAlert,
  FilterAlertRequestSchema,
  MAX_ACTIVE_FILTER_ALERTS,
  ProductListQuerySchema,
} from "@framerate/contracts";
import type { Db } from "@framerate/database";
import { Hono } from "hono";
import type { AppEnv } from "@/app";
import { listProducts } from "@/features/catalog/catalog.queries";
import { currentUser } from "@/features/identity/middleware";
import { AppError } from "@/shared/http/errors";

/**
 * El producto con stock más barato que cumple la búsqueda con el dato conocido. La lista ordena los "unknown" al final,
 * así que si el primero lo es, ninguno cumple con certeza. Es la misma consulta que ingest le hace a `/v1/products`.
 */
async function cheapestMatch(db: Db, category: Category, filters: string, assetsBaseUrl: string | undefined) {
  const params = new URLSearchParams(filters);
  const query = ProductListQuerySchema.safeParse({
    ...Object.fromEntries(params),
    brand: params.has("brand") ? params.getAll("brand") : undefined,
    spec: params.has("spec") ? params.getAll("spec") : undefined,
    category,
    sort: "price_asc",
    pageSize: 1,
  });
  if (!query.success) return null;
  const [first] = (await listProducts(db, query.data, assetsBaseUrl)).items;
  if (!first || first.specMatch === "unknown" || first.bestPrice === null) return null;
  return { slug: first.slug, name: first.name, imageUrl: first.imageUrl, price: first.bestPrice };
}

/** `/v1/me/filter-alerts` (#257): alertas sobre una búsqueda de categoría. Toda consulta va acotada a la cuenta. */
export const filterAlertRoutes = new Hono<AppEnv>()
  .get("/", async (c) => {
    const rows = await c.var.db.query
      .selectFrom("filter_alerts as a")
      .leftJoin("products as p", "p.id", "a.notified_product_id")
      .select([
        "a.id",
        "a.category",
        "a.filters",
        "a.target_price",
        "a.created_at",
        "a.notified_at",
        "a.notified_price",
        "p.slug",
        "p.name",
      ])
      .where("a.user_id", "=", currentUser(c).id)
      .orderBy("a.created_at", "desc")
      .execute();
    const alerts: FilterAlert[] = await Promise.all(
      rows.map(async (r) => ({
        id: r.id,
        category: r.category as Category,
        filters: r.filters,
        targetPrice: r.target_price,
        createdAt: r.created_at,
        // Sólo las activas (a lo más 5) consultan el catálogo; una cumplida muestra su aviso.
        cheapest:
          r.notified_at === null
            ? await cheapestMatch(c.var.db, r.category as Category, r.filters, c.env.ASSETS_BASE_URL)
            : null,
        notifiedAt: r.notified_at,
        notifiedPrice: r.notified_price,
        notifiedProduct: r.slug !== null && r.name !== null ? { slug: r.slug, name: r.name } : null,
      })),
    );
    return c.json({ alerts });
  })
  .put("/", async (c) => {
    const body = FilterAlertRequestSchema.parse(await c.req.json().catch(() => ({})));
    const filters = canonicalFilters(body.category, new URLSearchParams(body.filters));
    if (filters === null) throw new AppError(400, "invalid_filters", "Los filtros de la búsqueda no son válidos");
    const userId = currentUser(c).id;
    const db = c.var.db.query;
    const cheapest = await cheapestMatch(c.var.db, body.category, filters, c.env.ASSETS_BASE_URL);
    if (cheapest && body.targetPrice >= cheapest.price) {
      throw new AppError(400, "target_not_below_price", "El precio objetivo debe ser menor que el precio de hoy");
    }
    const { active } = await db
      .selectFrom("filter_alerts")
      .select((eb) => eb.fn.countAll<number>().as("active"))
      .where("user_id", "=", userId)
      .where("notified_at", "is", null)
      .where((eb) => eb.not(eb.and([eb("category", "=", body.category), eb("filters", "=", filters)])))
      .executeTakeFirstOrThrow();
    if (active >= MAX_ACTIVE_FILTER_ALERTS) {
      throw new AppError(
        409,
        "filter_alert_limit",
        `Puedes tener hasta ${MAX_ACTIVE_FILTER_ALERTS} alertas de búsqueda activas. Borra una para crear otra.`,
      );
    }
    // Reactivar es volver a crear: el objetivo nuevo deja la alerta activa otra vez.
    const row = {
      target_price: body.targetPrice,
      created_at: new Date().toISOString(),
      notified_at: null,
      notified_price: null,
      notified_product_id: null,
    };
    const { id } = await db
      .insertInto("filter_alerts")
      .values({ user_id: userId, category: body.category, filters, ...row })
      .onConflict((oc) => oc.columns(["user_id", "category", "filters"]).doUpdateSet(row))
      .returning("id")
      .executeTakeFirstOrThrow();
    return c.json({ id, filters, targetPrice: body.targetPrice });
  })
  .delete("/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const result = Number.isSafeInteger(id)
      ? await c.var.db.query
          .deleteFrom("filter_alerts")
          .where("user_id", "=", currentUser(c).id)
          .where("id", "=", id)
          .executeTakeFirst()
      : null;
    if (!result?.numDeletedRows) throw new AppError(404, "filter_alert_not_found", "No tienes esa alerta");
    return c.body(null, 204);
  });
