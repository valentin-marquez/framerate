import { CATEGORY_NAV_LABELS, type Category, categoryFromSlug } from "@framerate/contracts";
import { CategoryIcon } from "~/features/category/components/category-icon";
import { MouseFitPrompt } from "~/features/mouse-fit/components/mouse-fit-prompt";
import { SearchField } from "~/features/search/components/search-field";
import { Button } from "~/shared/components/primitives/button";
import type { CatalogData } from "../load-catalog";
import { useFilterParams } from "../use-filter-params";
import { activeFilterCount, FilterPanel } from "./filter-panel";

const SEARCH_NOUN: Record<Category, string> = {
  gpu: "tarjeta de video",
  cpu: "procesador",
  motherboard: "placa madre",
  ram: "memoria RAM",
  psu: "fuente de poder",
  ssd: "SSD",
  hdd: "disco duro",
  cpu_cooler: "refrigeración",
  case: "gabinete",
  case_fan: "ventilador",
  keyboard: "teclado",
  mouse: "mouse",
  microphone: "micrófono",
  monitor: "monitor",
};

/** Lo que va en el panel a la derecha del riel compacto, en una categoría: su título, el buscador y los filtros. */
export function CategoryPanel({ data }: { data: CatalogData }) {
  const { params, update } = useFilterParams();
  const count = activeFilterCount(params);
  const id = data.category ? categoryFromSlug(data.category) : undefined;
  return (
    <>
      <div className="flex h-10 shrink-0 items-center gap-2 px-1">
        {id && <CategoryIcon category={id} className="size-5" />}
        <h2 className="truncate font-medium text-foreground text-label-md">{id ? CATEGORY_NAV_LABELS[id] : ""}</h2>
        <span className="ml-auto shrink-0 text-muted-foreground text-paragraph-xs tabular-nums">
          {data.meta.total.toLocaleString("es-CL")}
        </span>
      </div>
      {id === "mouse" && <MouseFitPrompt variant="card" />}
      <SearchField withinCategory className="shrink-0" placeholder={id ? `Buscar ${SEARCH_NOUN[id]}` : undefined} />
      {/* El desvanecido de abajo avisa que hay más campos sin poner una barra de scroll gruesa. */}
      <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto overflow-x-hidden [mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]">
        <FilterPanel data={data} />
        {count > 0 && (
          <Button
            variant="outline"
            className="mt-4 w-full"
            onClick={() =>
              update({ brand: null, min_price: null, max_price: null, spec: null, fit_length: null, fit_width: null })
            }
          >
            Limpiar {count} {count === 1 ? "filtro" : "filtros"}
          </Button>
        )}
      </div>
    </>
  );
}
