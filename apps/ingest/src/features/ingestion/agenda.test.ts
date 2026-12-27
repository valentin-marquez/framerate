import { describe, expect, test } from "bun:test";
import { CRAWL_PERIOD_MS, keepsDailySnapshot, nextSlot, retryDelay, storeOffset } from "./agenda";

describe("agenda", () => {
  test("el desfase es estable, al minuto y dentro del período", () => {
    for (const slug of ["myshop", "pc-express", "tecnomas", "dust2"]) {
      const offset = storeOffset(slug, CRAWL_PERIOD_MS);
      expect(storeOffset(slug, CRAWL_PERIOD_MS)).toBe(offset);
      expect(offset % 60_000).toBe(0);
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset).toBeLessThan(CRAWL_PERIOD_MS);
    }
    expect(storeOffset("myshop", CRAWL_PERIOD_MS)).not.toBe(storeOffset("winpy", CRAWL_PERIOD_MS));
  });

  test("el próximo slot es >= now y avanza un período al pasarlo", () => {
    const period = 100;
    expect(nextSlot(0, period, 30)).toBe(30);
    expect(nextSlot(30, period, 30)).toBe(30);
    expect(nextSlot(31, period, 30)).toBe(130);
    expect(nextSlot(1000, period, 0)).toBe(1000);
  });

  test("de las corridas de un día, una sola guarda los snapshots diarios", () => {
    const day = Date.UTC(2026, 11, 26);
    for (const offset of [0, 47 * 60_000, CRAWL_PERIOD_MS - 60_000]) {
      const runs = Array.from({ length: 8 }, (_, k) => day + k * CRAWL_PERIOD_MS + offset);
      expect(runs.filter(keepsDailySnapshot)).toEqual([day + offset]);
    }
  });

  test("los reintentos esperan 5 min por intento", () => {
    expect(retryDelay(1)).toBe(5 * 60_000);
    expect(retryDelay(2)).toBe(10 * 60_000);
  });
});
