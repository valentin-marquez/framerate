import { type Category, HEALTH_THRESHOLDS } from "@framerate/contracts";
import type { Db } from "@framerate/database";
import { fromBool, parseJson, toBool, toJson } from "@framerate/database";
import { sql } from "kysely";
import type { NormalizedOffer, RawOffer } from "./domain/normalize";

/**
 * Acceso a datos de la ingesta. Todas las escrituras son idempotentes: si una
 * corrida se corta a la mitad y la cola la reintenta, el resultado es el mismo.
 */

export interface CrawlStats {
  seen: number;
  valid: number;
  quarantined: number;
  duplicates: number;
  created: number;
  updated: number;
  priceChanges: number;
  deactivated: number;
  /** true si se omitió desactivar ofertas no vistas porque la corrida parecía incompleta. */
  deactivationSkipped: boolean;
  /** Pipeline (#153): existentes con el mismo `norm_hash`, con hash distinto, encoladas, y rechazos nuevos. */
  reused: number;
  changed: number;
  enqueued: number;
  quarantineNew: number;
  /** Agotadas que nunca tuvimos: válidas, pero no se guardan. */
  skippedOutOfStock: number;
}

export const emptyStats = (): CrawlStats => ({
  seen: 0,
  valid: 0,
  quarantined: 0,
  duplicates: 0,
  created: 0,
  updated: 0,
  priceChanges: 0,
  deactivated: 0,
  deactivationSkipped: false,
  reused: 0,
  changed: 0,
  enqueued: 0,
  quarantineNew: 0,
  skippedOutOfStock: 0,
});

/** Una fila de refresco en `crawl_runs` (#121): lo pedido, lo devuelto, lo que cambió de precio o stock. */
export interface RefreshStats {
  requested: number;
  fetched: number;
  changed: number;
  missing: number;
  quarantined: number;
  /** El presupuesto de tiempo cortó la corrida: lo que quedó sin pedir sigue en la hora siguiente. */
  truncated: boolean;
}

/** Dominio de la tienda sin "www." (base del reclamo por DNS). */
export function domainOf(url: string): string {
  return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
}

export async function ensureStore(db: Db, store: { slug: string; name: string; url: string }, now: string) {
  const row = await db.query
    .insertInto("stores")
    .values({ slug: store.slug, name: store.name, url: store.url, domain: domainOf(store.url), created_at: now })
    .onConflict((oc) =>
      oc.column("slug").doUpdateSet({ name: store.name, url: store.url, domain: domainOf(store.url) }),
    )
    .returning(["id", "is_active"])
    .executeTakeFirstOrThrow();
  return { id: row.id, isActive: toBool(row.is_active) };
}

/** `category` es la categoría del crawl o `'refresh'` para el refresco horario (#121): `crawl_runs` no tiene CHECK. */
export async function startRun(
  db: Db,
  run: { id: string; storeId: number; category: Category | "refresh"; now: string },
) {
  await db.query
    .insertInto("crawl_runs")
    .values({ id: run.id, store_id: run.storeId, category: run.category, status: "running", started_at: run.now })
    .execute();
}

export async function finishRun(
  db: Db,
  runId: string,
  result: { status: "succeeded" | "failed"; stats: CrawlStats | RefreshStats; error?: string; now: string },
) {
  await db.query
    .updateTable("crawl_runs")
    .set({
      status: result.status,
      stats: toJson(result.stats),
      error: result.error ?? null,
      finished_at: result.now,
    })
    .where("id", "=", runId)
    .execute();
}

/**
 * Corridas que siguen `running` después del umbral de atascadas de la salud: el Worker murió a mitad (CPU o
 * subrequests) sin llegar a `finishRun`. La más larga medida dura ~4,5 min.
 */
export async function closeStuckRuns(db: Db, now: Date): Promise<number> {
  const before = new Date(now.getTime() - HEALTH_THRESHOLDS.stuckRunMinutes * 60_000).toISOString();
  const result = await db.query
    .updateTable("crawl_runs")
    .set({
      status: "failed",
      error: "Sin cierre: el Worker terminó a mitad de la corrida",
      finished_at: now.toISOString(),
    })
    .where("status", "=", "running")
    .where("started_at", "<", before)
    .executeTakeFirst();
  return Number(result.numUpdatedRows);
}

/** La del coordinador: si murió después de `finishRun`, la corrida ya cerrada no se toca. */
export async function closeInterruptedRun(db: Db, runId: string, now: Date) {
  await db.query
    .updateTable("crawl_runs")
    .set({ status: "failed", error: "interrumpida", finished_at: now.toISOString() })
    .where("id", "=", runId)
    .where("status", "=", "running")
    .execute();
}

/** Un rechazo que ya está registrado con el mismo hash no se repite (UNIQUE de 0022). Devuelve si se insertó. */
export async function addToQuarantine(
  db: Db,
  entry: {
    runId: string;
    storeId: number;
    externalId: string | null;
    reason: string;
    payload: unknown;
    hash: string;
    now: string;
  },
): Promise<boolean> {
  const result = await db.query
    .insertInto("quarantine")
    .orIgnore()
    .values({
      run_id: entry.runId,
      store_id: entry.storeId,
      external_id: entry.externalId,
      reason: entry.reason,
      payload: toJson(entry.payload),
      norm_hash: entry.hash,
      created_at: entry.now,
    })
    .executeTakeFirst();
  return Number(result.numInsertedOrUpdatedRows ?? 0) > 0;
}

/** Mismo plazo que los snapshots en R2: pasado eso, el rechazo ya no se puede reproducir. */
const QUARANTINE_DAYS = 14;

/** Cada corrida vuelve a registrar sus rechazos: sin purga la tabla crece sin fin. */
const STALE_HOURS = 48;
/** Más que esto de golpe es una caída nuestra (Cron, red), no de las tiendas: no se apaga nada. */
const STALE_MAX_SHARE = 0.3;

/**
 * Una tienda que deja de responder nunca corre `deactivateUnseen` (la corrida falla antes), y sus ofertas seguirían
 * publicadas con precios viejos (Tecno Saga, dominio caído el 08-10). Las que nadie vio en 48 h (8 ciclos) se apagan;
 * si la tienda vuelve, la corrida las reactiva. Devuelve los productos tocados, para recalcular su precio.
 */
export async function deactivateStale(
  db: Db,
  now: Date,
): Promise<{ deactivated: number; skipped: boolean; productIds: number[] }> {
  const before = new Date(now.getTime() - STALE_HOURS * 3_600_000).toISOString();
  const counts = await db.query
    .selectFrom("listings")
    .select([sql<number>`count(*)`.as("active"), sql<number>`coalesce(sum(last_seen_at < ${before}), 0)`.as("stale")])
    .where("is_active", "=", 1)
    .executeTakeFirstOrThrow();
  const active = Number(counts.active);
  const stale = Number(counts.stale);
  if (stale === 0) return { deactivated: 0, skipped: false, productIds: [] };
  if (stale > active * STALE_MAX_SHARE) return { deactivated: 0, skipped: true, productIds: [] };
  const rows = await db.query
    .updateTable("listings")
    .set({ is_active: 0, updated_at: now.toISOString() })
    .where("is_active", "=", 1)
    .where("last_seen_at", "<", before)
    .returning("product_id")
    .execute();
  const productIds = [...new Set(rows.map((r) => r.product_id).filter((id): id is number => id !== null))];
  return { deactivated: rows.length, skipped: false, productIds };
}

export async function purgeQuarantine(db: Db, now: Date): Promise<number> {
  const before = new Date(now.getTime() - QUARANTINE_DAYS * 86_400_000).toISOString();
  // El motivo de una oferta que sigue `failed` se queda: es lo único que explica por qué no se publica (#242).
  const result = await db.query
    .deleteFrom("quarantine")
    .where("created_at", "<", before)
    .where(({ not, exists, selectFrom }) =>
      not(
        exists(
          selectFrom("listings as l")
            .select("l.id")
            .whereRef("l.store_id", "=", "quarantine.store_id")
            .whereRef("l.external_id", "=", "quarantine.external_id")
            .where("l.is_active", "=", 1)
            .where("l.norm_status", "=", "failed"),
        ),
      ),
    )
    .executeTakeFirst();
  return Number(result.numDeletedRows);
}

const SUPPORT_RETENTION_DAYS = 365;
const PURGED_TICKET_EMAIL = "eliminado+%@framerate.invalid";

/**
 * Tickets de soporte de cuentas dadas de baja (#91): pasado el plazo desde `users.deleted_at` se borran sus mensajes y
 * se anonimizan correo y asunto. La fila queda para acreditar cómo se gestionó (una solicitud ARCO, Ley 19.628). El
 * correo anonimizado hace de marca: repetir la pasada, o retomarla tras un corte, no hace nada.
 */
export async function purgeDeletedAccountTickets(db: Db, now: Date): Promise<number> {
  const before = new Date(now.getTime() - SUPPORT_RETENTION_DAYS * 86_400_000).toISOString();
  const due = db.query
    .selectFrom("support_tickets")
    .select("id")
    .where("email", "not like", PURGED_TICKET_EMAIL)
    .where("user_id", "in", db.query.selectFrom("users").select("id").where("deleted_at", "<", before));
  await db.query.deleteFrom("support_messages").where("ticket_id", "in", due).execute();
  const result = await db.query
    .updateTable("support_tickets")
    .set({ email: sql<string>`'eliminado+ticket' || id || '@framerate.invalid'`, subject: "Ticket eliminado" })
    .where("id", "in", due)
    .executeTakeFirst();
  return Number(result.numUpdatedRows);
}

export interface UpsertResult {
  listingId: number;
  created: boolean;
  priceChanged: boolean;
  /** Nueva o con `norm_hash` distinto: queda `pending` y hay que normalizarla (de nuevo). */
  changed: boolean;
  /** Nada cambió: sólo falta `last_seen_at`, que se escribe por tanda con `touchSeen`. */
  touchOnly: boolean;
}

/**
 * Inserta o actualiza una oferta. Si el hash no cambió sólo se tocan precio, stock y disponibilidad (y nada si
 * tampoco cambiaron: `touchOnly`). Registra un punto de precio SÓLO si cambió precio o disponibilidad (o si es
 * nueva). Oferta + punto de precio se escriben en un mismo batch (atómico en D1). Lo nuevo nace oculto
 * (`visible = 0`) hasta que el vínculo termine (spec §8).
 */
export async function upsertListing(
  db: Db,
  storeId: number,
  offer: NormalizedOffer,
  now: string,
  hash: string,
  legacyHash?: string,
): Promise<UpsertResult | null> {
  const existing = await db.query
    .selectFrom("listings")
    .selectAll()
    .where("store_id", "=", storeId)
    .where("external_id", "=", offer.externalId)
    .executeTakeFirst();

  const identityFields = {
    url: offer.url,
    title: offer.title,
    raw_title: offer.rawTitle,
    category: offer.category,
    crawl_category: offer.category,
    brand: offer.brand,
    mpn: offer.mpn,
    gtin: offer.gtin,
    image_url: offer.imageUrl,
    image_urls: toJson(offer.imageUrls),
    attributes: toJson(offer.attributes),
    source_text: offer.sourceText,
    // Sale del título de la tienda, que entra al hash: sólo se reescribe si el título cambió, y no pisa una `tray` de
    // Haiku sobre el mismo título (#253).
    condition: offer.condition,
    norm_hash: hash,
  };
  const priceFields = {
    price_cash: offer.priceCash,
    price_card: offer.priceCard,
    in_stock: fromBool(offer.inStock),
    stock_quantity: offer.stockQuantity,
    is_active: 1 as const,
    last_seen_at: now,
  };
  const pricePoint = {
    price_cash: offer.priceCash,
    price_card: offer.priceCard,
    in_stock: fromBool(offer.inStock),
    observed_at: now,
  };

  // WooCommerce trae también los agotados (para bajar el stock de lo que teníamos): uno que nunca vimos no se guarda,
  // o cada tienda nueva encola miles en Haiku sin que se muestren (7.500 el 17-10-2026). Entra cuando tenga stock.
  if (!existing && !offer.inStock) return null;

  if (!existing) {
    await db.batch([
      db.query.insertInto("listings").values({
        store_id: storeId,
        external_id: offer.externalId,
        first_seen_at: now,
        ...identityFields,
        ...priceFields,
        norm_status: "pending",
        updated_at: now,
        visible: 0,
      }),
      // INSERT … SELECT: el punto de precio toma el id de la oferta insertada en el mismo batch.
      db.query
        .insertInto("price_points")
        .columns(["listing_id", "price_cash", "price_card", "in_stock", "observed_at"])
        .expression((eb) =>
          eb
            .selectFrom("listings")
            .select([
              "id",
              eb.val(pricePoint.price_cash).as("price_cash"),
              eb.val(pricePoint.price_card).as("price_card"),
              eb.val(pricePoint.in_stock).as("in_stock"),
              eb.val(pricePoint.observed_at).as("observed_at"),
            ])
            .where("store_id", "=", storeId)
            .where("external_id", "=", offer.externalId),
        ),
    ]);
    const inserted = await db.query
      .selectFrom("listings")
      .select("id")
      .where("store_id", "=", storeId)
      .where("external_id", "=", offer.externalId)
      .executeTakeFirstOrThrow();
    return { listingId: inserted.id, created: true, priceChanged: true, changed: true, touchOnly: false };
  }

  // Una oferta que vuelve a aparecer tras estar inactiva también es un cambio observable.
  const priceChanged =
    existing.price_cash !== offer.priceCash ||
    existing.price_card !== offer.priceCard ||
    toBool(existing.in_stock) !== offer.inStock ||
    !toBool(existing.is_active);
  // La misma oferta en dos categorías de la tienda (Wei 1162 en cpu_cooler y case_fan, Centrale en ssd y hdd): la
  // corrida que no es dueña sólo toca precio y stock, o cada pasada cambia el hash y Haiku la paga otra vez (#159).
  const foreign = toBool(existing.is_active) && (existing.crawl_category ?? existing.category) !== offer.category;
  // Hash viejo (con texto de ficha) de la misma entrada: se reescribe al nuevo sin volver a Haiku.
  const legacy = !foreign && existing.norm_hash !== hash && existing.norm_hash === legacyHash;
  // Una `failed` con el mismo hash no vuelve a Haiku: daba el mismo veredicto y se pagaba en cada corrida (#242).
  const changed = !foreign && !legacy && existing.norm_hash !== hash;
  const base = { listingId: existing.id, created: false };
  if (!changed && !priceChanged && !legacy) return { ...base, priceChanged: false, changed: false, touchOnly: true };

  const update = db.query
    .updateTable("listings")
    .set(
      changed
        ? { ...identityFields, ...priceFields, norm_status: "pending", updated_at: now }
        : legacy
          ? { ...priceFields, norm_hash: hash }
          : priceFields,
    )
    .where("id", "=", existing.id);
  await db.batch([
    update,
    ...(legacy
      ? [
          db.query
            .updateTable("listing_identity")
            .set({ input_hash: hash })
            .where("listing_id", "=", existing.id)
            .where("input_hash", "=", legacyHash),
        ]
      : []),
    ...(priceChanged ? [db.query.insertInto("price_points").values({ listing_id: existing.id, ...pricePoint })] : []),
  ]);
  return { ...base, priceChanged, changed, touchOnly: false };
}

// D1 acepta 100 parámetros por sentencia: los ids van en tandas y las tandas en un solo batch.
const ID_CHUNK = 90;

function chunks<T>(items: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += ID_CHUNK) out.push(items.slice(i, i + ID_CHUNK));
  return out;
}

/** `last_seen_at` de las ofertas sin cambios, por tanda: es lo único que `deactivateUnseen` necesita de ellas. */
export function touchSeen(db: Db, ids: readonly number[], now: string) {
  return db.batch(
    chunks(ids).map((c) => db.query.updateTable("listings").set({ last_seen_at: now }).where("id", "in", c)),
  );
}

/**
 * `updated_at` acompaña cada cambio de `norm_status` (y la baja), nunca el precio: el server mide con él la antigüedad de lo `pending`, y
 * si un cambio de precio lo moviera, `retryStuck` no alcanzaría nunca a una oferta que cambia a diario (#227).
 */
export function markPending(db: Db, ids: readonly number[], now: string) {
  return db.batch(
    chunks(ids).map((c) =>
      db.query.updateTable("listings").set({ norm_status: "pending", updated_at: now }).where("id", "in", c),
    ),
  );
}

/** Más que esto es un reintento acumulado, no una oferta suelta: sigue en el próximo Cron. */
const STUCK_HOURS = 24;
const STUCK_LIMIT = 1000;

/**
 * Ofertas activas que llevan más de 24 h `pending` o `normalized` (Haiku o el vínculo no las procesaron). Se les
 * avanza `updated_at` para que el próximo Cron no las repita; el estado no cambia: una `normalized` con identidad
 * vigente la reenvía el normalizador a `framerate-link` sin pagar de nuevo. Las `failed` no se reintentan.
 */
export async function retryStuck(db: Db, now: Date): Promise<number[]> {
  const before = new Date(now.getTime() - STUCK_HOURS * 3_600_000).toISOString();
  const rows = await db.query
    .selectFrom("listings")
    .select("id")
    .where("is_active", "=", 1)
    .where("norm_status", "in", ["pending", "normalized"])
    .where("updated_at", "<", before)
    .orderBy("id")
    .limit(STUCK_LIMIT)
    .execute();
  const ids = rows.map((r) => r.id);
  if (ids.length > 0) {
    await db.batch(
      chunks(ids).map((c) =>
        db.query.updateTable("listings").set({ updated_at: now.toISOString() }).where("id", "in", c),
      ),
    );
  }
  return ids;
}

/**
 * Ofertas activas para una etapa del pipeline: `normalize` las que no tienen identidad de la versión actual para su
 * hash actual (ni están ya encoladas), `link` las que sí la tienen. Sin `norm_hash` (no vistas desde el deploy) no
 * entran: el consumidor las saltaría; lo reciben en su próxima corrida. Por id, para que tandas sucesivas avancen.
 */
export async function listingsForStage(
  db: Db,
  input: { stage: "normalize" | "link"; version: number; category?: Category; store?: string; limit: number },
): Promise<number[]> {
  let query = db.query
    .selectFrom("listings as l")
    .select("l.id")
    .where("l.is_active", "=", 1)
    .where("l.norm_hash", "is not", null)
    .where((eb) => {
      const identity = eb.exists(
        eb
          .selectFrom("listing_identity as i")
          .select("i.listing_id")
          .whereRef("i.listing_id", "=", "l.id")
          .whereRef("i.input_hash", "=", "l.norm_hash")
          .where("i.version", "=", input.version),
      );
      return input.stage === "link" ? identity : eb.and([eb.not(identity), eb("l.norm_status", "!=", "pending")]);
    })
    .orderBy("l.id")
    .limit(input.limit);
  if (input.category) query = query.where("l.category", "=", input.category);
  if (input.store) {
    query = query.where("l.store_id", "in", db.query.selectFrom("stores").select("id").where("slug", "=", input.store));
  }
  return (await query.execute()).map((r) => r.id);
}

export async function countActiveListings(
  db: Db,
  storeId: number,
  category: Category,
): Promise<{ active: number; inStock: number }> {
  const row = await db.query
    .selectFrom("listings")
    .select((eb) => [eb.fn.countAll<number>().as("n"), eb.fn.sum<number>("in_stock").as("s")])
    .where("store_id", "=", storeId)
    .where((eb) => eb(eb.fn.coalesce("crawl_category", "category"), "=", category))
    .where("is_active", "=", 1)
    .executeTakeFirst();
  return { active: Number(row?.n ?? 0), inStock: Number(row?.s ?? 0) };
}

/**
 * Marca como inactivas las ofertas que la tienda ya no publica (no vistas en esta corrida). Se buscan por la
 * categoría de la corrida que las trajo, no por `category`, que el normalizador puede corregir (#97).
 */
export async function deactivateUnseen(
  db: Db,
  storeId: number,
  category: Category,
  runStartedAt: string,
  now: string,
  onlyIds?: number[],
) {
  let query = db.query
    .updateTable("listings")
    .set({ is_active: 0, updated_at: now })
    .where("store_id", "=", storeId)
    .where((eb) => eb(eb.fn.coalesce("crawl_category", "category"), "=", category))
    .where("is_active", "=", 1)
    .where("last_seen_at", "<", runStartedAt);
  if (onlyIds) query = query.where("id", "in", onlyIds);
  const rows = await query.returning("id").execute();
  return rows.length;
}

/** Las ofertas activas que esta corrida no vio, con un tope: más que eso no se revisa una por una. */
export async function unseenListings(db: Db, storeId: number, category: Category, runStartedAt: string, limit: number) {
  return db.query
    .selectFrom("listings")
    .select(["id", "url", "external_id as externalId"])
    .where("store_id", "=", storeId)
    .where((eb) => eb(eb.fn.coalesce("crawl_category", "category"), "=", category))
    .where("is_active", "=", 1)
    .where("last_seen_at", "<", runStartedAt)
    .limit(limit)
    .execute();
}

/** Las ofertas activas de una tienda por URL, de vuelta en la forma del adaptador (ver `CrawlContext.known`). */
export async function knownOffers(db: Db, storeSlug: string): Promise<Map<string, RawOffer>> {
  const rows = await db.query
    .selectFrom("listings as l")
    .innerJoin("stores as s", "s.id", "l.store_id")
    .selectAll("l")
    .where("s.slug", "=", storeSlug)
    .where("l.is_active", "=", 1)
    .execute();
  return new Map(
    rows.map((l) => [
      l.url,
      {
        externalId: l.external_id,
        url: l.url,
        title: l.raw_title ?? l.title,
        category: (l.crawl_category ?? l.category) as Category,
        priceCash: l.price_cash,
        priceCard: l.price_card,
        inStock: toBool(l.in_stock),
        stockQuantity: l.stock_quantity,
        brand: l.brand,
        mpn: l.mpn,
        gtin: l.gtin,
        imageUrls: parseJson<string[]>(l.image_urls, []),
        sourceText: l.source_text,
      },
    ]),
  );
}

export interface ImportantOffer {
  id: number;
  externalId: string;
  url: string;
  category: Category;
  productId: number;
  priceCash: number;
  priceCard: number | null;
  inStock: boolean;
  stockQuantity: number | null;
}

/**
 * Las ofertas que el refresco horario vuelve a leer (#121): las con stock que hoy deciden el mejor precio de un
 * producto con competencia, y las de los 500 productos más vistos. Las sin stock esperan al crawl de 6 h a propósito:
 * refrescarlas multiplica las peticiones, y el caso que importa (la que decide el precio se agota) sí queda cubierto.
 */
export async function listImportantOffers(db: Db, storeId: number, limit = 500): Promise<ImportantOffer[]> {
  const { rows } = await sql<{
    id: number;
    external_id: string;
    url: string;
    category: Category;
    product_id: number;
    price_cash: number;
    price_card: number | null;
    in_stock: number;
    stock_quantity: number | null;
  }>`
    SELECT l.id, l.external_id, l.url, l.category, l.product_id, l.price_cash, l.price_card, l.in_stock,
      l.stock_quantity
    FROM listings l JOIN products p ON p.id = l.product_id
    WHERE l.store_id = ${storeId} AND l.is_active = 1 AND l.in_stock = 1
      AND ((p.offer_count > 1 AND l.price_cash = p.best_price)
        OR p.id IN (SELECT id FROM products ORDER BY views_7d DESC LIMIT 500))
    ORDER BY l.last_seen_at
    LIMIT ${limit}`.execute(db.query);
  return rows.map((r) => ({
    id: r.id,
    externalId: r.external_id,
    url: r.url,
    category: r.category,
    productId: r.product_id,
    priceCash: r.price_cash,
    priceCard: r.price_card,
    inStock: toBool(r.in_stock),
    stockQuantity: r.stock_quantity,
  }));
}

/**
 * Precio y stock de una oferta conocida, nada más: título, categoría, marca, producto y `is_active` son del crawl
 * completo. El punto de precio sale con la misma regla que en `upsertListing`. Devuelve si cambió precio o
 * disponibilidad (lo que mueve el resumen); `null` si no cambió nada y basta con `touchSeen`.
 */
export async function refreshListing(db: Db, current: ImportantOffer, offer: NormalizedOffer, now: string) {
  const priceChanged =
    current.priceCash !== offer.priceCash || current.priceCard !== offer.priceCard || current.inStock !== offer.inStock;
  if (!priceChanged && current.stockQuantity === offer.stockQuantity) return null;
  await db.batch([
    db.query
      .updateTable("listings")
      .set({
        price_cash: offer.priceCash,
        price_card: offer.priceCard,
        in_stock: fromBool(offer.inStock),
        stock_quantity: offer.stockQuantity,
        last_seen_at: now,
      })
      .where("id", "=", current.id),
    ...(priceChanged
      ? [
          db.query.insertInto("price_points").values({
            listing_id: current.id,
            price_cash: offer.priceCash,
            price_card: offer.priceCard,
            in_stock: fromBool(offer.inStock),
            observed_at: now,
          }),
        ]
      : []),
  ]);
  return { priceChanged };
}
