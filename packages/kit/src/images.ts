/**
 * Variante de un ancho de la foto propia (`products/<hash>.webp` → `products/<hash>-w400.webp`), por clave de R2 o por
 * URL del CDN. Lo que no es una copia propia (URL de la tienda) vuelve igual: no tiene variantes.
 */
export function imageVariant(keyOrUrl: string, width: 400): string {
  return keyOrUrl.replace(/(products\/[0-9a-f]{32})\.webp$/, `$1-w${width}.webp`);
}

/**
 * Fotos que no se muestran aunque una tienda las publique como propias (#250), por huella visual (dHash de 64 bits,
 * 16 hex, la que devuelve el resizer en `x-dhash`). Para sumar una: `bun apps/resizer/scripts/audit-images.ts`.
 */
export const BLOCKED_IMAGE_HASHES = [
  // "Aún no tenemos una foto para este producto", el placeholder con mascota de otro comparador.
  "0c1c3a347eaeae8e",
];

/** La más parecida de las fotos reales del catálogo quedó a 14 bits; 6 deja pasar recompresión y cambio de tamaño. */
const MAX_DISTANCE = 6;

export function isBlockedImage(dhash: string): boolean {
  return BLOCKED_IMAGE_HASHES.some((blocked) => {
    let diff = BigInt(`0x${dhash}`) ^ BigInt(`0x${blocked}`);
    let bits = 0;
    for (; diff; diff >>= 1n) bits += Number(diff & 1n);
    return bits <= MAX_DISTANCE;
  });
}
