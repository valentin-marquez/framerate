import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Button } from "~/shared/components/primitives/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/shared/components/primitives/select";
import { cn } from "~/shared/lib/utils";
import { PAGE_SIZES } from "../load-catalog";
import { useFilterParams } from "../use-filter-params";

const SORT_OPTIONS = [
  { value: "popularity", label: "Más populares" },
  { value: "price_asc", label: "Precio: menor a mayor" },
  { value: "price_desc", label: "Precio: mayor a menor" },
  { value: "name", label: "Nombre" },
  { value: "discount", label: "Mayor descuento" },
] as const;

const PAGE_OPTIONS = [...PAGE_SIZES].sort((a, b) => a - b).map((n) => ({ value: String(n), label: String(n) }));

function Pick({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={(v) => v != null && onChange(String(v))}>
      <SelectTrigger aria-label={label}>
        <SelectValue>{(v: string) => options.find((o) => o.value === v)?.label ?? v}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Barra de la lista, sobre las entradas: el orden a la izquierda; cuántas por página, el tramo que se ve y las
 * flechas a la derecha. El paginador completo va al final de la grilla.
 */
export function CatalogToolbar({
  total,
  page,
  totalPages,
  pageSize,
  defaultSort,
  onPageChange,
  lead,
  trail,
  className,
}: {
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
  defaultSort: string;
  onPageChange: (page: number) => void;
  /** Lo que va antes del orden: el botón de filtros en teléfono. */
  lead?: ReactNode;
  /** Lo que va después del orden: la alerta sobre la búsqueda. */
  trail?: ReactNode;
  className?: string;
}) {
  const { params, update } = useFilterParams();
  const sort = params.get("sort") ?? defaultSort;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    // Una sola línea en todos los anchos: con flex-wrap, en teléfono la paginación bajaba o no según el largo del orden
    // elegido y la barra cambiaba de alto.
    <div className={cn("flex items-center gap-3", className)}>
      {lead}
      <Pick
        label="Ordenar por"
        value={sort}
        options={SORT_OPTIONS}
        onChange={(v) => update({ sort: v === defaultSort ? null : v })}
      />
      {trail}
      {/* En teléfono no cabe junto a Filtros y el orden; la paginación completa sigue al pie de la grilla. */}
      <div className="ml-auto hidden items-center gap-3 text-muted-foreground text-paragraph-sm md:flex">
        <span>Por página</span>
        <Pick
          label="Productos por página"
          value={String(pageSize)}
          options={PAGE_OPTIONS}
          onChange={(v) => update({ limit: Number(v) === PAGE_SIZES[0] ? null : v })}
        />
        {total > 0 && (
          <span className="tabular-nums">
            {from} a {to} de {total.toLocaleString("es-CL")}
          </span>
        )}
        <div className="flex">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Página anterior"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="rounded-full disabled:opacity-30"
          >
            <IconChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Página siguiente"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="rounded-full disabled:opacity-30"
          >
            <IconChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
