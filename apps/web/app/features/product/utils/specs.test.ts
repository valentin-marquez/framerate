import { expect, test } from "bun:test";
import { getSpecsSummary } from "./specs";

const spec = (key: string, value: string | number | boolean) => ({ key, value, knowledge: false });

test("lo que no está en la huella sale de las specs de la ficha", () => {
  expect(
    getSpecsSummary({
      category: "cpu",
      attributes: { model: "ryzen 7 5700x" },
      specs: [spec("socket", "AM4"), spec("cores_total", 8), spec("threads", 16)],
    }),
  ).toEqual(["AM4", "8 núcleos", "16 hilos"]);
  expect(
    getSpecsSummary({
      category: "cpu_cooler",
      attributes: { type: "aio", radiatorMm: 360 },
      specs: [spec("fan_count", 3)],
    }),
  ).toEqual(["Líquida 360 mm", "3 ventiladores"]);
  expect(
    getSpecsSummary({
      category: "case",
      attributes: { formFactor: "mid tower" },
      specs: [spec("max_gpu_length_mm", 420)],
    }),
  ).toEqual(["Mid tower", "Gráfica hasta 420 mm"]);
  expect(getSpecsSummary({ category: "case", attributes: { formFactor: "matx" }, specs: [] })).toEqual(["Micro ATX"]);
  expect(getSpecsSummary({ category: "cpu", attributes: {}, specs: [] })).toEqual([]);
});
