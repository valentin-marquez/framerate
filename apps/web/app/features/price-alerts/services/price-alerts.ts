import type { Category, FilterAlertList, PriceAlertList, ProductPage } from "@framerate/contracts";
import { ApiError, api } from "~/shared/lib/api";

export const priceAlertsService = {
  /** Las alertas de la cuenta con sesión, activas y cumplidas. */
  list: () => api.get<PriceAlertList>("/v1/me/price-alerts"),

  /** Crea la alerta del producto o le cambia el objetivo; si estaba cumplida, la reactiva. */
  save: (productId: number, targetPrice: number) =>
    api.put<{ targetPrice: number }>(`/v1/me/price-alerts/${productId}`, { targetPrice }),

  remove: (productId: number) => api.delete<void>(`/v1/me/price-alerts/${productId}`),
};

export const filterAlertsService = {
  /** Las alertas de búsqueda de la cuenta; las activas traen el más barato de hoy. */
  list: () => api.get<FilterAlertList>("/v1/me/filter-alerts"),

  /** Crea la alerta de esa búsqueda o le cambia el objetivo. `filters` va en la forma de `canonicalFilters`. */
  save: (alert: { category: Category; filters: string; targetPrice: number }) =>
    api.put<{ id: number; filters: string; targetPrice: number }>("/v1/me/filter-alerts", alert),

  remove: (id: number) => api.delete<void>(`/v1/me/filter-alerts/${id}`),

  /**
   * Precio del producto con stock más barato que cumple la búsqueda con el dato conocido, igual que lo calcula la
   * alerta: por precio los "unknown" van al final, así que si el primero lo es, ninguno cumple con certeza.
   */
  cheapest: async (category: Category, filters: string) => {
    const query = new URLSearchParams(filters);
    const params: Record<string, string | string[]> = { category, sort: "price_asc", pageSize: "1" };
    for (const key of new Set(query.keys())) params[key] = query.getAll(key);
    const [first] = (await api.get<ProductPage>("/v1/products", { params })).items;
    return first && first.specMatch !== "unknown" ? first.bestPrice : null;
  },
};

/** Objetivo que se propone: el más bajo del período si hoy está más caro; si no, un 5 % menos que hoy. */
export function suggestedTarget(today: number, lowest: number | null) {
  return lowest !== null && lowest < today ? lowest : Math.floor((today * 0.95) / 10) * 10;
}

export type AlertError = "empty" | "price" | "limit" | "failed";

export function alertError(error: unknown): AlertError {
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === "price_alert_limit" || code === "filter_alert_limit") return "limit";
  if (code === "target_not_below_price") return "price";
  return "failed";
}
