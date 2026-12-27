import { describe, expect, test } from "bun:test";
import { canonicalFilters, filterAlertLabel, filterAlertPath } from "./filter-alerts";

const q = (s: string) => new URLSearchParams(s);

describe("canonicalFilters", () => {
  test("el orden de los filtros no cambia la búsqueda, y lo repetido cuenta una vez", () => {
    const a = canonicalFilters("ram", q("spec=type:ddr4&spec=casLatency:16&brand=corsair&spec=type:ddr4"));
    const b = canonicalFilters("ram", q("brand=corsair&spec=casLatency:16&spec=type:ddr4"));
    expect(a).toBe(b);
    expect(a).toBe("brand=corsair&spec=casLatency%3A16&spec=type%3Addr4");
  });

  test("el precio máximo, el orden y la página no son parte de la búsqueda; el mínimo sí, con cualquiera de sus nombres", () => {
    expect(canonicalFilters("ram", q("max_price=50000&maxPrice=1&sort=price_asc&page=3&limit=48&q=hola"))).toBe("");
    expect(canonicalFilters("ram", q("min_price=10000"))).toBe("minPrice=10000");
    expect(canonicalFilters("ram", q("minPrice=10000"))).toBe("minPrice=10000");
  });

  test("un filtro ajeno a la categoría o mal formado invalida la búsqueda", () => {
    expect(canonicalFilters("ram", q("spec=vram:12"))).toBeNull();
    expect(canonicalFilters("ram", q("spec=type"))).toBeNull();
    expect(canonicalFilters("ram", q("minPrice=-5"))).toBeNull();
    expect(canonicalFilters("ram", q("fit_length=106-122"))).toBeNull();
    expect(canonicalFilters("mouse", q("fit_length=106-122"))).toBe("fit_length=106-122");
  });
});

test("la búsqueda en palabras sigue el orden del panel y la ruta vuelve a los nombres de la web", () => {
  const filters = canonicalFilters(
    "ram",
    q("spec=modules:1&spec=casLatency:16&spec=type:ddr4&brand=xpg&brand=western-digital&min_price=10000"),
  ) as string;
  expect(filterAlertLabel("ram", filters)).toBe(
    "Memoria RAM: Western Digital o XPG, DDR4, 1 módulo, CL16 o menos, desde $10.000",
  );
  expect(filterAlertLabel("ram", "")).toBe("Memoria RAM");
  expect(filterAlertPath("ram", filters)).toBe(
    "/categoria/memorias-ram?brand=western-digital&brand=xpg&min_price=10000&spec=casLatency%3A16&spec=modules%3A1&spec=type%3Addr4",
  );
  expect(filterAlertPath("ram", "")).toBe("/categoria/memorias-ram");
});
