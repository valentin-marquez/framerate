import {
  CATEGORY_FACETS,
  CATEGORY_LABELS,
  CATEGORY_SLUGS,
  FAMILY_FIELDS,
  facetValueLabel,
  type ProductDetail,
  type ProductVariant,
} from "@framerate/contracts";
import { IconChevronRight } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";
import { Card, CardFooter } from "~/shared/components/primitives/card";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import type { SpecRow } from "../utils/spec-labels";

/**
 * Ficha técnica y familia (#101) en una tarjeta con pestañas, para que la columna izquierda no crezca con las dos. La
 * familia son los demás de la misma RTX 5070, la misma DDR5 32 GB a 6000, de cualquier marca, con cuánto más o menos
 * cuestan que este; con más de los que trae la API, enlaza a la categoría filtrada. Cambiar de pestaña es instantáneo:
 * sólo la marca se desliza.
 */
export function ProductSpecs({ product, specs }: { product: ProductDetail; specs: SpecRow[] }) {
  const family = familyOf(product);
  const rows: (ProductVariant & { current?: boolean })[] = [
    { slug: product.slug, name: product.name, imageUrl: product.imageUrl, bestPrice: product.bestPrice, current: true },
    ...product.variants,
  ];
  const more = product.variantsTotal - product.variants.length;
  const tabs = [
    ...(specs.length > 0 || product.mpn ? [{ key: "ficha", label: "Ficha técnica" }] : []),
    ...(product.variants.length > 0 ? [{ key: "versiones", label: `Versiones ${rows.length}` }] : []),
  ];
  const [chosen, setTab] = useState(tabs[0]?.key);
  if (tabs.length === 0) return null;
  const tab = tabs.some((t) => t.key === chosen) ? chosen : tabs[0]?.key;
  const at = tabs.findIndex((t) => t.key === tab);
  return (
    <Card className="gap-0">
      <div
        role="tablist"
        className="relative grid border-foreground/[0.07] border-b"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === tab}
            onClick={() => setTab(t.key)}
            className={cn(
              "cursor-pointer py-3 text-label-sm transition-colors",
              t.key === tab ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
        <span
          aria-hidden
          className="absolute bottom-[-1px] left-0 h-0.5 bg-foreground transition-transform duration-base ease-in-out motion-reduce:transition-none"
          style={{ width: `${100 / tabs.length}%`, transform: `translateX(${at * 100}%)` }}
        />
      </div>

      {tab === "ficha" ? (
        <>
          {specs.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 py-4">
              {specs.map(({ label, value, knowledge }) => (
                <div key={label} className="min-w-0">
                  <dt className="text-muted-foreground text-paragraph-xs">{label}</dt>
                  <dd className="break-words text-foreground text-label-sm">
                    {value}
                    {knowledge && <span className="text-muted-foreground"> *</span>}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <CardFooter className="block text-muted-foreground">
            {specs.length > 0 && "Sacada de las fichas de las tiendas."}
            {specs.some((s) => s.knowledge) && (
              <span className="block">* Ninguna tienda lo indica: es el dato conocido del modelo.</span>
            )}
            {product.mpn && (
              <span className="block">
                Código del fabricante <span className="font-mono">{product.mpn}</span>
              </span>
            )}
          </CardFooter>
        </>
      ) : (
        <>
          <ul
            aria-label={family.label ? `Todas las ${family.label}` : "Versiones"}
            className="max-h-96 divide-y divide-foreground/[0.06] overflow-y-auto"
          >
            {rows.map((v) => {
              const diff = versus(v.bestPrice, product.bestPrice);
              const inner = (
                <>
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate text-paragraph-sm",
                      v.current ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {v.name}
                  </span>
                  {diff && !v.current && (
                    <span
                      className={cn(
                        "shrink-0 text-paragraph-xs tabular-nums",
                        diff.startsWith("−") ? "text-success" : "text-muted-foreground",
                      )}
                    >
                      {diff}
                    </span>
                  )}
                  <span className="w-20 shrink-0 text-right text-label-sm text-foreground tabular-nums">
                    {v.bestPrice === null ? (
                      <span className="text-muted-foreground">Sin stock</span>
                    ) : (
                      formatCLP(v.bestPrice)
                    )}
                  </span>
                </>
              );
              return (
                <li key={v.slug}>
                  {v.current ? (
                    <div aria-current="page" className="flex items-center gap-3 bg-foreground/[0.03] px-4 py-2.5">
                      {inner}
                    </div>
                  ) : (
                    <Link
                      to={`/producto/${v.slug}`}
                      viewTransition
                      className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-foreground/[0.03]"
                    >
                      {inner}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
          {more > 0 && family.href && (
            <CardFooter>
              <Link
                to={family.href}
                className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
              >
                {more === 1 ? "Ver la que falta" : `Ver las ${more} que faltan`} en {CATEGORY_LABELS[product.category]}
                <IconChevronRight className="size-3.5" />
              </Link>
            </CardFooter>
          )}
        </>
      )}
    </Card>
  );
}

/** "−$3.600" o "+$3.600" contra el producto abierto; nada si cuesta lo mismo o alguno no tiene precio. */
function versus(price: number | null, current: number | null) {
  if (price === null || current === null || price === current) return null;
  return `${price < current ? "−" : "+"}${formatCLP(Math.abs(price - current))}`;
}

/** Título de la familia desde las facetas ("RTX 5070 12 GB") y el filtro de la categoría que la lista entera. */
function familyOf(product: ProductDetail): { label: string; href: string | null } {
  const fields = FAMILY_FIELDS[product.category] ?? [];
  const facets = CATEGORY_FACETS[product.category];
  const parts: string[] = [];
  const specs: string[] = [];
  for (const field of fields) {
    const value = product.attributes[field];
    if (value === undefined) continue;
    const facet = facets.find((f) => f.key === field);
    parts.push(facet ? facetValueLabel(facet, String(value)) : String(value));
    if (facet) specs.push(`spec=${encodeURIComponent(`${field}:${value}`)}`);
  }
  return {
    label: parts.join(" "),
    // Si algún campo de la familia no es faceta, no hay filtro que la muestre completa.
    href:
      specs.length === fields.length && specs.length > 0
        ? `/categoria/${CATEGORY_SLUGS[product.category]}?${specs.join("&")}`
        : null,
  };
}
