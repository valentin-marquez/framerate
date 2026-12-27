import { expect, test } from "bun:test";
import { ApiError } from "~/shared/lib/api";
import { alertError, suggestedTarget } from "./price-alerts";

test("propone el más bajo del período, o un 5 % menos si hoy ya es el más bajo", () => {
  expect(suggestedTarget(649_990, 589_990)).toBe(589_990);
  expect(suggestedTarget(589_990, 589_990)).toBe(560_490);
  expect(suggestedTarget(649_990, null)).toBe(617_490);
  // Redondear hacia arriba dejaba el objetivo igual al precio de hoy en productos baratos.
  expect(suggestedTarget(100, null)).toBe(90);
});

test("traduce los códigos de la API y deja el resto como falla genérica", () => {
  expect(alertError(new ApiError(409, "", null, "price_alert_limit"))).toBe("limit");
  expect(alertError(new ApiError(409, "", null, "filter_alert_limit"))).toBe("limit");
  expect(alertError(new ApiError(400, "", null, "target_not_below_price"))).toBe("price");
  expect(alertError(new TypeError("Failed to fetch"))).toBe("failed");
});
