import { describe, expect, test } from "bun:test";
import { clampCamera, fitCamera, MAX_ZOOM, MIN_ZOOM, parseCamera, serializeCamera, zoomAt } from "./camera";

describe("zoomAt", () => {
  test("el punto bajo el cursor no se mueve", () => {
    const before = { x: 100, y: 50, z: 1 };
    const after = zoomAt(before, 300, 200, 2);
    // Punto del mundo bajo (300, 200) antes y después.
    expect((300 - before.x) / before.z).toBeCloseTo((300 - after.x) / after.z);
    expect((200 - before.y) / before.z).toBeCloseTo((200 - after.y) / after.z);
    expect(after.z).toBe(2);
  });

  test("respeta los límites de zoom", () => {
    expect(zoomAt({ x: 0, y: 0, z: 1 }, 0, 0, 100).z).toBe(MAX_ZOOM);
    expect(zoomAt({ x: 0, y: 0, z: 1 }, 0, 0, 0.0001).z).toBe(MIN_ZOOM);
  });
});

describe("fitCamera", () => {
  test("centra y no agranda más allá del 100 %", () => {
    expect(fitCamera({ width: 100, height: 100 }, { width: 1000, height: 800 })).toEqual({ x: 450, y: 350, z: 1 });
  });

  test("achica un mundo más grande que la pantalla", () => {
    const cam = fitCamera({ width: 4000, height: 1000 }, { width: 1096, height: 800 });
    expect(cam.z).toBeCloseTo(0.25);
  });
});

describe("persistencia", () => {
  test("ida y vuelta", () => {
    const cam = { x: -120, y: 33.5, z: 0.75 };
    expect(parseCamera(serializeCamera(cam))).toEqual(cam);
  });

  test("descarta lo dañado, lo enorme y lo de otra versión", () => {
    expect(parseCamera(null)).toBeNull();
    expect(parseCamera("{no es json")).toBeNull();
    expect(parseCamera("x".repeat(600))).toBeNull();
    expect(parseCamera(JSON.stringify({ v: 2, x: 0, y: 0, z: 1 }))).toBeNull();
    expect(parseCamera(JSON.stringify({ v: 1, x: "0", y: 0, z: 1 }))).toBeNull();
  });

  test("acota valores fuera de rango", () => {
    expect(clampCamera({ x: Number.NaN, y: 1e9, z: 50 })).toEqual({ x: 48, y: 100_000, z: MAX_ZOOM });
  });
});
