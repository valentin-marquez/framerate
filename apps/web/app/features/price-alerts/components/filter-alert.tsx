import { canonicalFilters, categoryFromSlug, filterAlertLabel } from "@framerate/contracts";
import { IconBell, IconBellCheck } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useUser } from "~/features/auth/hooks/useAuth";
import {
  useFilterAlerts,
  useRemoveFilterAlert,
  useSaveFilterAlert,
} from "~/features/price-alerts/hooks/usePriceAlerts";
import { filterAlertsService, suggestedTarget } from "~/features/price-alerts/services/price-alerts";
import { Button } from "~/shared/components/primitives/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/primitives/dialog";
import { filterAlertKeys } from "~/shared/lib/query-keys";
import { formatCLP } from "~/shared/utils/format";
import { PriceAlertRow, SEARCH_COPY } from "./price-alert";

/**
 * La alerta sobre la búsqueda que la lista tiene a la vista (#257), junto al orden: el botón dice si ya hay una y abre
 * en un diálogo el mismo control de la ficha. Lo que se sigue es el producto más barato que cumple los filtros de la
 * URL, así que cambiar un filtro cambia la alerta que el botón muestra. `total` es cuántos productos trae hoy la lista.
 */
export function FilterAlert({ category, params, total }: { category: string; params: URLSearchParams; total: number }) {
  const [open, setOpen] = useState(false);
  const user = useUser();
  const id = categoryFromSlug(category);
  const filters = id ? canonicalFilters(id, params) : null;
  // El más barato se consulta recién al abrir el diálogo: nadie paga esa petición por sólo mirar la categoría.
  const cheapest = useQuery({
    queryKey: filterAlertKeys.cheapest(id ?? "", filters ?? ""),
    queryFn: () => (id && filters !== null ? filterAlertsService.cheapest(id, filters) : null),
    enabled: open && !!id && filters !== null,
  });
  const { data } = useFilterAlerts({ enabled: !!user });
  const save = useSaveFilterAlert();
  const remove = useRemoveFilterAlert();
  if (!id || filters === null) return null;

  const active = data?.alerts.find((a) => a.category === id && a.filters === filters && a.notifiedAt === null);
  const today = cheapest.data ?? null;
  const known = cheapest.isSuccess;
  const label = active ? `Alerta en ${formatCLP(active.targetPrice)}` : "Avísame si baja";

  return (
    <>
      {/* En teléfono la barra ya lleva Filtros y el orden: aquí queda sólo la campana. */}
      <Button variant="secondary" className="shrink-0 max-sm:px-2.5" onClick={() => setOpen(true)}>
        {active ? <IconBellCheck className="text-success" /> : <IconBell />}
        <span className="max-sm:sr-only">{label}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-3xl border-border/60 bg-card p-5 sm:p-6">
          <div className="flex flex-col gap-5">
            <DialogHeader className="pr-8">
              <DialogTitle>Alerta de precio</DialogTitle>
              <DialogDescription>{filterAlertLabel(id, filters)}</DialogDescription>
            </DialogHeader>
            <DialogClose />
            <div className="space-y-1.5">
              <PriceAlertRow
                // Otra búsqueda, u otro precio de hoy, es otro formulario: vuelve con su objetivo propuesto.
                key={`${filters}:${today}`}
                copy={SEARCH_COPY}
                today={today}
                returning={known ? today === null : total === 0}
                suggested={today === null ? 0 : suggestedTarget(today, null)}
                target={active?.targetPrice ?? null}
                loggedIn={!!user}
                onSave={(targetPrice) => save.mutateAsync({ category: id, filters, targetPrice })}
                onRemove={async () => {
                  if (active) await remove.mutateAsync(active.id);
                }}
              />
              {/* La línea existe desde que se abre (vacía mientras carga) para que el diálogo no salte. */}
              <p className="min-h-4 text-muted-foreground text-paragraph-xs">
                {!known
                  ? ""
                  : today === null
                    ? "Hoy nada con stock cumple estos filtros."
                    : `Lo más barato hoy: ${formatCLP(today)}`}
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
