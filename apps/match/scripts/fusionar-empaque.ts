// Fusiona los procesadores que quedaron separados sólo por el empaque (Box, Tray, "box with cooler") antes de #253:
// el modelo anclado es clave única en CPU, así que dos productos con el mismo modelo son el mismo. Uso:
//   bun scripts/fusionar-empaque.ts            en seco: lista los grupos y a cuál se fusionaría cada uno
//   FRAMERATE_COOKIE='<cookie de sesión de moderador>' bun scripts/fusionar-empaque.ts --apply
// --apply usa la API del panel (POST /v1/admin/products/:a/merge/:b), la misma vía que el Gatekeeper.

import { fileURLToPath } from "node:url";
import { $ } from "bun";

const DB_DIR = fileURLToPath(new URL("../../../packages/database/", import.meta.url));
const API = process.env.FRAMERATE_API ?? "https://api.framerate.cl";
const apply = process.argv.includes("--apply");

const out = await $`bunx wrangler d1 execute framerate --remote --json --command ${`SELECT l.product_id,
  lower(json_extract(i.identity, '$.model')) model, json_extract(i.identity, '$.packaging') packaging, p.name
  FROM listings l JOIN listing_identity i ON i.listing_id = l.id JOIN products p ON p.id = l.product_id
  WHERE l.is_active = 1 AND l.category = 'cpu' AND l.product_id IS NOT NULL
    AND i.version = (SELECT max(version) FROM listing_identity x WHERE x.listing_id = l.id)`}`
  .cwd(DB_DIR)
  .quiet()
  .text();
const rows = JSON.parse(out)[0].results as {
  product_id: number;
  model: string | null;
  packaging: string | null;
  name: string;
}[];

// Producto → su modelo (sólo si todas sus ofertas dicen el mismo), cuántas ofertas tiene y sus empaques.
const products = new Map<number, { name: string; models: Set<string>; packagings: Set<string>; offers: number }>();
for (const r of rows) {
  const p = products.get(r.product_id) ?? { name: r.name, models: new Set(), packagings: new Set(), offers: 0 };
  if (r.model) p.models.add(r.model);
  p.packagings.add(r.packaging || "?");
  p.offers++;
  products.set(r.product_id, p);
}
const byModel = new Map<string, number[]>();
for (const [id, p] of products) {
  if (p.models.size !== 1) continue;
  const [model] = p.models;
  byModel.set(model as string, [...(byModel.get(model as string) ?? []), id]);
}

const isTray = (id: number) => /\btray\b/i.test(products.get(id)?.name ?? "");
const groups = [...byModel]
  // Sólo los separados por empaque: si ningún producto dice uno distinto (kits de servidor de HPE o Lenovo sin empaque
  // informado), pueden ser productos distintos y se dejan para el Gatekeeper.
  .filter(([, ids]) => {
    const packagings = new Set(ids.flatMap((id) => [...(products.get(id)?.packagings ?? [])]).filter((p) => p !== "?"));
    return ids.length > 1 && (packagings.size > 1 || ids.some(isTray));
  })
  .map(([model, ids]) => {
    // Queda el de nombre sin "Tray" con más ofertas: su nombre pasa a ser el de todas y conserva el slug con tráfico.
    const [into, ...from] = ids.toSorted(
      (a, b) =>
        Number(isTray(a)) - Number(isTray(b)) || (products.get(b)?.offers ?? 0) - (products.get(a)?.offers ?? 0),
    );
    return { model, into: into as number, from };
  });
for (const g of groups) {
  const describe = (id: number) => {
    const p = products.get(id);
    return `${id} "${p?.name}" (${p?.offers} ofertas, ${[...(p?.packagings ?? [])].join("/")})`;
  };
  console.log(`${g.model}: ${g.from.map(describe).join(", ")} → ${describe(g.into)}`);
}
console.log(
  JSON.stringify({ productos: products.size, grupos: groups.length, fusiones: groups.flatMap((g) => g.from).length }),
);

if (apply) {
  const cookie = process.env.FRAMERATE_COOKIE;
  if (!cookie) throw new Error("--apply necesita FRAMERATE_COOKIE con una sesión de moderador");
  for (const g of groups)
    for (const from of g.from) {
      const res = await fetch(`${API}/v1/admin/products/${g.into}/merge/${from}`, {
        method: "POST",
        headers: { cookie, origin: "https://framerate.cl" },
      });
      console.log(`${from} → ${g.into}: ${res.status} ${await res.text()}`);
    }
}
