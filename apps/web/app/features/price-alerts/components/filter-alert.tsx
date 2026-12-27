import { canonicalFilters, categoryFromSlug } from "@framerate/contracts";
import { useQuery } from "@tanstack/react-query";
import { useUser } from "~/features/auth/hooks/useAuth";
import {
  useFilterAlerts,
  useRemoveFilterAlert,
  useSaveFilterAlert,
} from "~/features/price-alerts/hooks/usePriceAlerts";
import { filterAlertsService, suggestedTarget } from "~/features/price-alerts/services/price-alerts";
import { filterAlertKeys } from "~/shared/lib/query-keys";
import { formatCLP } from "~/shared/utils/format";
import { PriceAlertRow, SEARCH_COPY } from "./price-alert";

/**
 * La alerta sobre la búsqueda que el panel de filtros tiene a la vista (#257): el mismo control de la ficha, pero lo que
 * se sigue es el producto más barato que cumple los filtros. `total` es cuántos productos muestra hoy la lista.
 */
export function FilterAlert({ category, params, total }: { category: string; params: URLSearchParams; total: number }) {
  const user = useUser();
  const id = categoryFromSlug(category);
  const filters = id ? canonicalFilters(id, params) : null;
  // El más barato sólo se consulta con sesión: sin ella el control invita a entrar antes de mirar el precio.
  const cheapest = useQuery({
    queryKey: filterAlertKeys.cheapest(id ?? "", filters ?? ""),
    queryFn: () => (id && filters !== null ? filterAlertsService.cheapest(id, filters) : null),
    enabled: !!user && !!id && filters !== null,
  });
  const { data } = useFilterAlerts({ enabled: !!user });
  const save = useSaveFilterAlert();
  const remove = useRemoveFilterAlert();
  if (!id || filters === null) return null;

  const active = data?.alerts.find((a) => a.category === id && a.filters === filters && a.notifiedAt === null);
  const today = cheapest.data ?? null;
  const known = cheapest.isSuccess;

  return (
    <div className="space-y-1.5 border-border border-t pt-4">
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
      {/* La línea existe desde el primer pintado (vacía mientras carga) para que el panel no salte. */}
      {user && (
        <p className="min-h-4 text-muted-foreground text-paragraph-xs">
          {!known
            ? ""
            : today === null
              ? "Hoy nada con stock cumple estos filtros."
              : `Lo más barato hoy: ${formatCLP(today)}`}
        </p>
      )}
    </div>
  );
}
