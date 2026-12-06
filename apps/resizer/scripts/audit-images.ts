// Auditoría de las fotos del CDN contra las huellas vetadas (#250).
//   bun apps/resizer/scripts/audit-images.ts               recorre las copias de producción
//   bun apps/resizer/scripts/audit-images.ts --hash <url>  imprime la huella de una foto, para sumarla a la lista
// Importa kit por ruta: el resizer no depende del workspace (el Dockerfile sólo instala sharp).
import { BLOCKED_IMAGE_HASHES, imageVariant } from "../../../packages/kit/src/images";
import { dhash } from "../src/index";

const CDN = "https://cdn.framerate.cl";
const NEAR = 10;

const fetchHash = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return dhash(await res.arrayBuffer());
};

const distance = (a: string, b: string) =>
  [...(BigInt(`0x${a}`) ^ BigInt(`0x${b}`)).toString(2)].filter((c) => c === "1").length;

const hashArg = process.argv.indexOf("--hash");
if (hashArg !== -1) {
  const url = process.argv[hashArg + 1];
  if (!url) throw new Error("Falta la URL después de --hash");
  console.log(await fetchHash(url));
  process.exit(0);
}

const out =
  await Bun.$`bunx wrangler d1 execute framerate --remote --json --command ${"select distinct image_key from products where image_key is not null"}`
    .cwd(`${import.meta.dir}/../../../packages/database`)
    .quiet()
    .text();
const keys = (JSON.parse(out)[0].results as { image_key: string }[]).map((r) => r.image_key);
console.log(`${keys.length} fotos distintas`);

const results: { key: string; hash: string; distance: number }[] = [];
const failed: string[] = [];
let next = 0;
const worker = async () => {
  while (next < keys.length) {
    const key = keys[next++] as string;
    try {
      // La variante de 400 pesa menos; las copias viejas pueden no tenerla.
      const hash = await fetchHash(`${CDN}/${imageVariant(key, 400)}`).catch(() => fetchHash(`${CDN}/${key}`));
      results.push({ key, hash, distance: Math.min(...BLOCKED_IMAGE_HASHES.map((b) => distance(hash, b))) });
    } catch (error) {
      failed.push(`${key}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
};
await Promise.all(Array.from({ length: 24 }, worker));

results.sort((a, b) => a.distance - b.distance);
const near = results.filter((r) => r.distance <= NEAR);
console.log(
  `\n${results.length} con huella, ${failed.length} fallidas, ${near.length} a ${NEAR} bits o menos de una vetada`,
);
for (const r of near) console.log(`  ${r.distance}  ${r.hash}  ${CDN}/${r.key}`);
console.log("\nLas 10 más cercanas:");
for (const r of results.slice(0, 10)) console.log(`  ${r.distance}  ${r.hash}  ${CDN}/${r.key}`);
if (failed.length) console.log(`\nFallidas:\n  ${failed.slice(0, 20).join("\n  ")}`);
