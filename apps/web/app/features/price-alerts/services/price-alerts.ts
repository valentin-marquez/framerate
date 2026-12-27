import type { PriceAlertList } from "@framerate/contracts";
import { ApiError, api } from "~/shared/lib/api";

export const priceAlertsService = {
  /** Las alertas de la cuenta con sesión, activas y cumplidas. */
  list: () => api.get<PriceAlertList>("/v1/me/price-alerts"),

  /** Crea la alerta del producto o le cambia el objetivo; si estaba cumplida, la reactiva. */
  save: (productId: number, targetPrice: number) =>
    api.put<{ targetPrice: number }>(`/v1/me/price-alerts/${productId}`, { targetPrice }),

  remove: (productId: number) => api.delete<void>(`/v1/me/price-alerts/${productId}`),
};

/** Objetivo que se propone: el más bajo del período si hoy está más caro; si no, un 5 % menos que hoy. */
export function suggestedTarget(today: number, lowest: number | null) {
  return lowest !== null && lowest < today ? lowest : Math.floor((today * 0.95) / 10) * 10;
}

export type AlertError = "empty" | "price" | "limit" | "failed";

export function alertError(error: unknown): AlertError {
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === "price_alert_limit") return "limit";
  if (code === "target_not_below_price") return "price";
  return "failed";
}
