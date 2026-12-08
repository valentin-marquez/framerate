import { Link, useSearchParams } from "react-router";
import { FilterPanel } from "~/features/catalog/components/filter-panel";
import { type CatalogData, loadCatalog } from "~/features/catalog/load-catalog";
import type { Route } from "./+types/page";

/*
 * Arnés de /emil:break-ui para el panel de filtros (sólo desarrollo). Los datos entran por el loader y lo elegido por
 * la URL, como en /categoria: el componente no se toca.
 */
export const meta = () => [{ title: "Peor caso: panel de filtros" }, { name: "robots", content: "noindex" }];

type Data = CatalogData;

// Marcas y modelos reales de tarjetas de video con los nombres más largos que publican las tiendas.
const LONG_BRANDS = [
  ["powercolor", "PowerColor Red Devil Limited Edition"],
  ["asrock", "ASRock Phantom Gaming"],
  ["sapphire", "Sapphire Technology"],
  ["gigabyte", "Gigabyte AORUS"],
  ["msi", "MSI"],
  ["zotac", "ZOTAC Gaming"],
  ["pny", "PNY"],
  ["inno3d", "INNO3D"],
  ["galax", "GALAX"],
  ["xfx", "XFX"],
  ["biostar", "Biostar"],
  ["palit", "Palit Microsystems"],
  ["asus", "ASUS ROG Strix"],
] as const;

function worst(d: Data): Data {
  return {
    ...d,
    meta: { ...d.meta, total: 12480 },
    priceRange: { min: 1990, max: 24990000 },
    brands: LONG_BRANDS.map(([slug, name], i) => ({ slug, name, count: 12480 - i * 931 })),
    facets: d.facets.map((f, i) =>
      f.key === "chipset"
        ? {
            ...f,
            unknownCount: 1,
            values: [
              { value: "rtx 5070 ti super", label: "GeForce RTX 5070 Ti SUPER", count: 1204 },
              { value: "radeon pro w7900 dual slot", label: "Radeon PRO W7900 Dual Slot 48GB", count: 3 },
              { value: "rx 9070 xt", label: "RX 9070 XT", count: 1 },
              ...f.values,
            ],
          }
        : { ...f, unknownCount: i % 2 ? 12480 : 0 },
    ),
  };
}

function empty(d: Data): Data {
  return { ...d, meta: { ...d.meta, total: 0 }, priceRange: null as never, brands: [], facets: [] };
}

function one(d: Data): Data {
  return {
    ...d,
    meta: { ...d.meta, total: 1 },
    priceRange: { min: 549990, max: 549990 },
    brands: d.brands.slice(0, 1).map((b) => ({ ...b, count: 1 })),
    facets: d.facets.map((f) => ({
      ...f,
      unknownCount: 0,
      values: f.values.slice(0, 1).map((v) => ({ ...v, count: 1 })),
    })),
  };
}

export async function loader({ url }: Route.LoaderArgs) {
  const d = await loadCatalog(url, "tarjetas-de-video");
  const mode = url.searchParams.get("data");
  return mode === "worst" ? worst(d) : mode === "empty" ? empty(d) : mode === "one" ? one(d) : d;
}

// Lo elegido en el peor caso: 13 marcas (el número del título pasa a dos cifras), modelos largos y un umbral.
const STATES = [
  ["Demo", ""],
  [
    "Peor caso",
    `data=worst&${LONG_BRANDS.map(([s]) => `brand=${s}`).join("&")}&spec=chipset:rtx 5070 ti super&spec=chipset:radeon pro w7900 dual slot&spec=chipset:rx 9070 xt&spec=vram:16`,
  ],
  ["Vacío", "data=empty"],
  ["Uno", "data=one&spec=vram:8"],
] as const;

export default function FilterLimits({ loaderData }: Route.ComponentProps) {
  const [params] = useSearchParams();
  const mode = params.get("data") ?? "";
  return (
    <div className="flex flex-wrap items-start gap-8 p-6 pb-24">
      <section>
        <p className="mb-2 text-muted-foreground text-paragraph-xs">Isla de escritorio (240 px)</p>
        <div className="panel-surface w-60 rounded-3xl border border-border/70 p-3 shadow-lg">
          <FilterPanel data={loaderData} />
        </div>
      </section>
      <section>
        <p className="mb-2 text-muted-foreground text-paragraph-xs">Hoja de teléfono (320 px)</p>
        <div className="w-80 rounded-t-3xl border border-border/60 bg-card px-3 pt-3">
          <FilterPanel data={loaderData} inline />
        </div>
      </section>
      <nav
        aria-label="Datos del arnés"
        className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-full bg-neutral-200 p-1 font-sans text-[13px] text-neutral-600"
      >
        {STATES.map(([label, query]) => {
          const on = (query.match(/data=(\w+)/)?.[1] ?? "") === mode;
          return (
            <Link
              key={label}
              to={`?${query}`}
              replace
              className={on ? "rounded-full bg-white px-3 py-1 text-neutral-900 shadow-sm" : "px-3 py-1"}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
