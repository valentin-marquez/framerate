import { psuSizing, type QuoteDetail } from "@framerate/contracts";
import { IconAlertTriangle, IconChevronDown, IconCircleCheck, IconCircleX, IconHelpCircle } from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { Badge } from "~/shared/components/primitives/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/shared/components/primitives/card";
import { useTranslation } from "~/shared/hooks/use-translation";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import { CompatibilityList } from "./quote-compatibility";

const COMPAT = {
  valid: { label: "Compatible", badge: "success", icon: IconCircleCheck },
  warning: { label: "Con advertencias", badge: "warn", icon: IconAlertTriangle },
  incompatible: { label: "Incompatible", badge: "destructive", icon: IconCircleX },
  unknown: { label: "Sin revisar", badge: "secondary", icon: IconHelpCircle },
} as const;

/** El total y lo que lo acompaña: compatibilidad (despliega los chequeos), consumo, lo que no suma y las acciones. */
export function QuoteSummary({
  quote,
  actions,
}: {
  quote: Pick<QuoteDetail, "items" | "totals" | "compatibility">;
  /** Compartir y "Guardar como", a todo el ancho. */
  actions?: ReactNode;
}) {
  const { t } = useTranslation();
  const [showChecks, setShowChecks] = useState(false);
  const { compatibility, totals } = quote;
  const look = COMPAT[compatibility.status];
  const watts = compatibility.estimatedWatts;
  const checks = compatibility.checks.length;
  const missing = quote.items.filter((item) => item.isSelected && !item.offer).length;

  if (quote.items.length === 0)
    return (
      <Card>
        <CardHeader>
          <CardTitle>Todavía no tiene componentes</CardTitle>
          <CardDescription>El total y la compatibilidad aparecen con el primero.</CardDescription>
        </CardHeader>
        {actions && <CardContent className="grid gap-2">{actions}</CardContent>}
      </Card>
    );

  return (
    <Card>
      <CardHeader>
        <CardDescription>{t("total_cash")}</CardDescription>
        <CardTitle
          // La key la vuelve a montar al cambiar: la cifra nueva sube 4 px. Sin fundido, para que los clics seguidos
          // en + no la hagan parpadear al reiniciar la animación.
          key={totals.cash}
          className="slide-in-from-bottom-1 animate-in text-title-h3 tabular-nums duration-fast ease-out"
        >
          {formatCLP(totals.cash)}
        </CardTitle>
        <CardDescription className="text-paragraph-xs tabular-nums">
          {t("total_normal")} {formatCLP(totals.card)}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-expanded={showChecks}
            aria-controls="compatibilidad"
            disabled={checks === 0}
            title={checks === 0 ? "Agrega procesador, placa y RAM para revisarla" : undefined}
            onClick={() => setShowChecks((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-0.5 disabled:cursor-default"
          >
            <Badge variant={look.badge} className="h-6 px-2.5 text-label-sm">
              <look.icon data-icon="inline-start" />
              {look.label}
            </Badge>
            {checks > 0 && (
              <IconChevronDown
                aria-hidden
                className={cn(
                  "size-4 text-muted-foreground transition-transform ease-in-out",
                  showChecks && "rotate-180",
                )}
              />
            )}
          </button>
          {watts && (
            <Badge variant="secondary" className="h-6 px-2.5 tabular-nums">
              ~{watts.toLocaleString("es-CL")} W, fuente de {psuSizing(watts).recommended.toLocaleString("es-CL")} W
            </Badge>
          )}
          {missing > 0 && (
            <Badge variant="warn" className="h-6 px-2.5">
              {missing === 1 ? "1 sin stock no suma" : `${missing} sin stock no suman`}
            </Badge>
          )}
        </div>
        {showChecks && (
          <CompatibilityList
            compatibility={compatibility}
            className="fade-in-0 slide-in-from-top-1 animate-in rounded-xl shadow-none duration-fast ease-out"
          />
        )}
        {actions && <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{actions}</div>}
      </CardContent>
    </Card>
  );
}
