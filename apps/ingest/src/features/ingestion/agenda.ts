/** Cuándo corre cada tienda (#201): lógica pura del coordinador, sin runtime del Durable Object. */

/** Un solo proceso cada 3 h: el refresco horario aparte salía caro en Durable Objects (#235). */
export const CRAWL_PERIOD_MS = 3 * 60 * 60_000;
/** Refresco liviano de precio y stock (#121, fase 2), con su propio desfase por tienda. Apagado (#235). */
export const REFRESH_PERIOD_MS = 60 * 60_000;
/** La corrida del día que guarda los snapshots `"daily"` (#256): la que parte en las primeras 3 h UTC, una por ciclo. */
export const keepsDailySnapshot = (now: number) => now % 86_400_000 < CRAWL_PERIOD_MS;
/** Tras el tercer intento fallido la tarea se descarta; el slot siguiente la vuelve a crear. */
export const MAX_ATTEMPTS = 3;

/** Desfase estable de la tienda dentro del período (FNV-1a del slug), al minuto: reparte las tiendas en el período. */
export function storeOffset(slug: string, period: number): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return (hash % Math.floor(period / 60_000)) * 60_000;
}

/** El próximo instante `>= now` de la forma `k * period + offset`. */
export function nextSlot(now: number, period: number, offset: number): number {
  return Math.ceil((now - offset) / period) * period + offset;
}

/** Igual que la cola de antes: 5 min por intento. */
export function retryDelay(attempts: number): number {
  return 5 * 60_000 * attempts;
}
