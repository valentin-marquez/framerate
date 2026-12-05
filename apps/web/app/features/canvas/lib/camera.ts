/** Cámara del lienzo: un punto del mundo se ve en pantalla en `mundo * z + (x, y)`. */
export type Camera = { x: number; y: number; z: number };

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 3;
const MAX_OFFSET = 100_000;
const STORAGE_VERSION = 1;

export const RESET_CAMERA: Camera = { x: 48, y: 48, z: 1 };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function clampCamera({ x, y, z }: Camera): Camera {
  return {
    x: Number.isFinite(x) ? clamp(x, -MAX_OFFSET, MAX_OFFSET) : RESET_CAMERA.x,
    y: Number.isFinite(y) ? clamp(y, -MAX_OFFSET, MAX_OFFSET) : RESET_CAMERA.y,
    z: Number.isFinite(z) ? clamp(z, MIN_ZOOM, MAX_ZOOM) : RESET_CAMERA.z,
  };
}

/** Acerca o aleja manteniendo fijo el punto de pantalla (px, py), relativo al lienzo. */
export function zoomAt(camera: Camera, px: number, py: number, factor: number): Camera {
  const z = clamp(camera.z * factor, MIN_ZOOM, MAX_ZOOM);
  const k = z / camera.z;
  return clampCamera({ x: px - (px - camera.x) * k, y: py - (py - camera.y) * k, z });
}

/** Encuadra un mundo de `content` px dentro de `viewport`, sin agrandar más allá del 100 %. */
export function fitCamera(
  content: { width: number; height: number },
  viewport: { width: number; height: number },
  padding = 48,
): Camera {
  if (content.width <= 0 || content.height <= 0) return RESET_CAMERA;
  const z = clamp(
    Math.min((viewport.width - padding * 2) / content.width, (viewport.height - padding * 2) / content.height, 1),
    MIN_ZOOM,
    MAX_ZOOM,
  );
  return clampCamera({ x: (viewport.width - content.width * z) / 2, y: (viewport.height - content.height * z) / 2, z });
}

export function serializeCamera(camera: Camera): string {
  return JSON.stringify({ v: STORAGE_VERSION, ...clampCamera(camera) });
}

/** `null` si no hay nada guardado, si está dañado o si es de un formato que no conocemos. */
export function parseCamera(raw: string | null): Camera | null {
  if (!raw || raw.length > 512) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return null;
    const { v, x, y, z } = data as Record<string, unknown>;
    if (v !== STORAGE_VERSION || typeof x !== "number" || typeof y !== "number" || typeof z !== "number") return null;
    return clampCamera({ x, y, z });
  } catch {
    return null;
  }
}
