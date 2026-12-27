import { FACET_SECTIONS, type FacetSection, facetOptionLabel } from "@framerate/contracts";
import { IconChevronDown } from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { FilterAlert } from "~/features/price-alerts/components/filter-alert";
import { cn } from "~/shared/lib/utils";
import { type CatalogData, categoryFacets } from "../load-catalog";
import { specValue, useFilterParams } from "../use-filter-params";
import { type FieldOption, FilterField, PriceSlider } from "./filter-fields";

/** Lo marcado siempre se ve, aunque ya no tenga productos con los otros filtros: queda en 0 y se puede quitar. */
function withSelected(options: FieldOption[], selected: string[], labelOf: (value: string) => string = (v) => v) {
  const missing = selected.filter((v) => !options.some((o) => o.value === v));
  return [...options, ...missing.map((value) => ({ value, label: labelOf(value), count: 0 }))];
}

const number = (value: string | null) => (value && Number.isFinite(Number(value)) ? Number(value) : null);

/** Cantidad de filtros aplicados (el texto de búsqueda no cuenta: no es del panel). */
export function activeFilterCount(params: URLSearchParams) {
  return (
    params.getAll("brand").length +
    params.getAll("spec").length +
    (params.get("min_price") || params.get("max_price") ? 1 : 0) +
    (params.get("fit_length") || params.get("fit_width") ? 1 : 0)
  );
}

/** Cuántos marcados, junto al título de una sección plegada: lo filtrado no se esconde sin decirlo. */
function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="rounded-full bg-primary px-1.5 text-label-2xs text-primary-foreground tabular-nums leading-4">
      {n}
    </span>
  );
}

const SECTION_ORDER = Object.keys(FACET_SECTIONS) as FacetSection[];

/**
 * Cuerpo de filtros de una categoría, en secciones (`section` de cada faceta en contracts): precio y marca abren "Lo
 * esencial". Todas abiertas; el título pliega la suya. Lo comparten el panel (escritorio) y la hoja (teléfono, `inline`).
 */
export function FilterPanel({
  data,
  inline,
}: {
  data: Pick<CatalogData, "brands" | "facets" | "priceRange" | "category" | "meta">;
  inline?: boolean;
}) {
  const { params, update } = useFilterParams();
  const [closed, setClosed] = useState<FacetSection[]>([]);
  const brandSel = params.getAll("brand");
  const specs = params.getAll("spec");
  const definitions = categoryFacets(data.category);
  const range = data.priceRange;
  const bounds =
    range?.min != null && range.max != null && range.min < range.max ? { min: range.min, max: range.max } : null;
  const priceSet = params.get("min_price") || params.get("max_price") ? 1 : 0;

  const sections = new Map<FacetSection, { fields: ReactNode[]; active: number }>(
    SECTION_ORDER.map((id) => [id, { fields: [], active: 0 }]),
  );
  const essential = sections.get("essential");
  if (essential && bounds) {
    essential.active += priceSet;
    essential.fields.push(
      <PriceSlider
        key="price"
        bounds={bounds}
        min={number(params.get("min_price"))}
        max={number(params.get("max_price"))}
        onCommit={(min, max) =>
          update({ min_price: min === null ? null : String(min), max_price: max === null ? null : String(max) })
        }
      />,
    );
  }
  if (essential && data.category) {
    essential.active += brandSel.length;
    essential.fields.push(
      <FilterField
        key="brand"
        inline={inline}
        label="Marca"
        options={withSelected(
          data.brands.map((b) => ({ value: b.slug, label: b.name, count: b.count })),
          brandSel,
        )}
        selected={brandSel}
        onToggle={(slug) =>
          update({ brand: brandSel.includes(slug) ? brandSel.filter((s) => s !== slug) : [...brandSel, slug] })
        }
        onClear={() => update({ brand: null })}
      />,
    );
  }
  for (const def of definitions) {
    // Sin productos con los otros filtros la API no devuelve la faceta: el campo se queda, vacío, y no salta el panel.
    const f = data.facets.find((x) => x.key === def.key) ?? {
      key: def.key,
      label: def.label,
      values: [],
      unknownCount: 0,
    };
    const selected = specs.map((t) => specValue(t, f.key)).filter((v) => v !== null);
    const section = sections.get(def.section ?? "essential");
    if (!section) continue;
    section.active += selected.length;
    section.fields.push(
      <FilterField
        key={f.key}
        inline={inline}
        label={def.label}
        options={withSelected(f.values, selected, (v) => facetOptionLabel(def, v))}
        selected={selected}
        single={!!def.threshold}
        note={
          f.unknownCount > 0
            ? `${f.unknownCount.toLocaleString("es-CL")} sin este dato ${f.unknownCount === 1 ? "aparece" : "aparecen"} al final`
            : undefined
        }
        onToggle={(value) => {
          const token = `${f.key}:${value}`;
          // Un mínimo o un máximo es uno solo: elegir otro valor reemplaza al anterior.
          const others = def.threshold ? specs.filter((t) => specValue(t, f.key) === null) : specs;
          update({ spec: specs.includes(token) ? specs.filter((t) => t !== token) : [...others, token] });
        }}
        onClear={() => update({ spec: specs.filter((t) => specValue(t, f.key) === null) })}
      />,
    );
  }

  // En mouses, "si calza" es si calza en la mano.
  const labelOf = (id: FacetSection) =>
    id === "fit" && data.category === "mouses" ? "Tamaño y peso" : FACET_SECTIONS[id];

  return (
    <div className="flex flex-col gap-5">
      {[...sections].map(([id, { fields, active }]) => {
        if (!fields.length) return null;
        const open = !closed.includes(id);
        return (
          <section key={id} className="flex flex-col gap-2">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setClosed((c) => (open ? [...c, id] : c.filter((x) => x !== id)))}
              className="flex h-7 items-center gap-2 rounded-md px-1 text-left text-foreground text-label-sm"
            >
              {labelOf(id)}
              {!open && <Count n={active} />}
              <IconChevronDown
                className={cn("ml-auto size-4 text-muted-foreground transition-transform", open && "rotate-180")}
              />
            </button>
            {/* Sin animar el alto (lo de abajo se acomoda al instante): los campos entran con opacidad y 4 px, y al
                plegar se van secos, que la salida es más rápida que la entrada. */}
            {open && (
              <div className="flex flex-col gap-2 fade-in-0 slide-in-from-top-1 animate-in duration-fast ease-out">
                {fields}
              </div>
            )}
          </section>
        );
      })}
      {data.category && <FilterAlert category={data.category} params={params} total={data.meta.total} />}
    </div>
  );
}
