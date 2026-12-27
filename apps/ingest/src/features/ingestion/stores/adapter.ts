import type { Category } from "@framerate/contracts";
import type { Logger } from "@framerate/kit";
import type { RawOffer } from "../domain/normalize";
import type { HttpClient } from "./http";

/**
 * Contrato de una tienda. Cada tienda es código a medida (su HTML/API es único),
 * pero TODAS exponen esta misma forma, así el resto del sistema no sabe ni le
 * importa cómo se scrapea cada una.
 *
 * Reglas para implementar un adaptador:
 *  1. Sólo extrae y entrega datos crudos. No normaliza MPN, no deduce marcas,
 *     no decide nada: eso es de `normalize` y `matching`.
 *  2. Nunca inventa identificadores. Si la tienda no publica el MPN del
 *     fabricante, `mpn: null`. (El sistema anterior fabricaba "TIENDA-slug"
 *     y eso rompía el matching.)
 *  3. Guarda la respuesta cruda con `ctx.snapshot` para poder reprocesar
 *     sin volver a scrapear y depurar parsers con datos reales.
 *  4. Tiene fixtures y tests con respuestas reales guardadas.
 */
export interface StoreAdapter {
  /** Categorías que la tienda vende. Las que no aparecen no se crawlean. */
  readonly categories: Partial<Record<Category, readonly string[]>>;
  crawlCategory(category: Category, ctx: CrawlContext): AsyncIterable<RawOffer>;
  /** Refresco horario (#121): vuelve a leer ofertas ya conocidas. Entrega sólo las que la tienda devolvió; las demás
   * se omiten (no es una baja: desactivar es trabajo del crawl completo). Sin implementar, la tienda no se refresca. */
  refreshOffers?(refs: readonly OfferRef[], ctx: CrawlContext): AsyncIterable<RawOffer>;
}

/** Una oferta conocida para el refresco. `category` viaja porque la respuesta de la tienda no la trae. */
export interface OfferRef {
  externalId: string;
  url: string;
  category: Category;
}

export interface CrawlContext {
  http: HttpClient;
  log: Logger;
  /** Persiste una respuesta cruda (R2). `name` es relativo a la corrida. `"daily"` es para lo que se pide una vez
   * por producto (fichas): se guarda sólo en una corrida al día, porque cada escritura a R2 se cobra (#256). */
  snapshot(name: string, body: string, keep?: "daily"): Promise<void>;
  /** La última oferta guardada de esta tienda con esa URL (activa), tal como la entregó el adaptador. Para tiendas
   * que cobran una petición por ficha: si el listado no cambió, se reusa en vez de volver a pedirla. */
  known?(url: string): Promise<RawOffer | undefined>;
}

export interface StoreDefinition {
  slug: string;
  name: string;
  url: string;
  adapter: StoreAdapter;
  /** Espera mínima entre requests a esta tienda, si su rate limit pide más que el valor por defecto del cliente HTTP. */
  minIntervalMs?: number;
  /** Tope por request si la tienda tarda más que los 20 s por defecto del cliente HTTP (CCLink, #220). */
  timeoutMs?: number;
  /** Reintentos por request si el 3 por defecto del cliente HTTP no alcanza a cubrir los cortes por 429 de la tienda. */
  retries?: number;
  /** `relay`: sale por el relay del servidor propio (#154) porque la tienda corta las IPs de Cloudflare; su dominio tiene
   * que estar en `apps/relay/src/hosts.ts`. Sin configurar, o con el relay caído, sale directo. */
  egress?: "relay";
  /** Motivo por el que no se rastrea (el cron la salta). La tienda sigue registrada: sus ofertas y su ficha se conservan. */
  pausedReason?: string;
}
