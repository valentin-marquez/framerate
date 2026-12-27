import { z } from "zod";

/** Alertas activas que puede tener una cuenta; las cumplidas no cuentan. */
export const MAX_ACTIVE_PRICE_ALERTS = 20;

/** Tope del objetivo: ocho dígitos, muy por sobre cualquier producto del catálogo. */
export const MAX_PRICE_ALERT_TARGET = 99_999_999;

export const PriceAlertRequestSchema = z.object({
  targetPrice: z.number().int().positive().max(MAX_PRICE_ALERT_TARGET),
});
export type PriceAlertRequest = z.infer<typeof PriceAlertRequestSchema>;

export const PriceAlertSchema = z.object({
  product: z.object({
    id: z.number().int(),
    slug: z.string(),
    name: z.string(),
    imageUrl: z.url().nullable(),
    /** El precio que la ficha destaca hoy; null sin stock. */
    bestPrice: z.number().int().nonnegative().nullable(),
  }),
  targetPrice: z.number().int().positive(),
  createdAt: z.string(),
  /** Cuándo y a qué precio avisó; null mientras sigue activa. */
  notifiedAt: z.string().nullable(),
  notifiedPrice: z.number().int().nullable(),
});
export type PriceAlert = z.infer<typeof PriceAlertSchema>;

export const PriceAlertListSchema = z.object({ alerts: z.array(PriceAlertSchema) });
export type PriceAlertList = z.infer<typeof PriceAlertListSchema>;
