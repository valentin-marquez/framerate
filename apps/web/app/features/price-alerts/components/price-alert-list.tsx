import { MAX_ACTIVE_PRICE_ALERTS, type PriceAlert } from "@framerate/contracts";
import { IconPhotoOff, IconTrash } from "@tabler/icons-react";
import { Link } from "react-router";
import { SettingsGroup, SettingsSection } from "~/features/settings/components/settings-parts";
import { Button } from "~/shared/components/primitives/button";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";

const dayMonth = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", timeZone: "America/Santiago" });

const reached = ({ product, targetPrice, notifiedAt }: PriceAlert) =>
  notifiedAt !== null || (product.bestPrice !== null && product.bestPrice <= targetPrice);

function status({ product, targetPrice, notifiedAt, notifiedPrice }: PriceAlert) {
  if (notifiedAt) return `Te avisamos el ${dayMonth.format(new Date(notifiedAt))}, a ${formatCLP(notifiedPrice ?? 0)}`;
  if (product.bestPrice === null) return "Sin stock por ahora";
  // El aviso sale con la revisión de cada hora.
  if (product.bestPrice <= targetPrice) return "Ya llegó a tu precio: el correo va en camino";
  return `Faltan ${formatCLP(product.bestPrice - targetPrice)} para tu precio`;
}

/** Las alertas de la cuenta en ajustes: qué producto, a qué precio, cómo va hoy y quitarla. */
export function PriceAlertList({
  alerts,
  onRemove,
  removingId,
}: {
  alerts: PriceAlert[];
  onRemove: (alert: PriceAlert) => void;
  /** Producto cuya alerta se está quitando. */
  removingId?: number | null;
}) {
  const active = alerts.filter((a) => a.notifiedAt === null).length;

  return (
    <SettingsSection
      title="Alertas de precio"
      description={`Te escribimos una vez por correo cuando un producto llega a tu precio. ${active} de ${MAX_ACTIVE_PRICE_ALERTS} activas.`}
    >
      {alerts.length === 0 ? (
        <p className="rounded-3xl border border-border border-dashed px-5 py-8 text-center text-muted-foreground text-sm">
          Todavía no tienes alertas. Se crean desde la ficha de cualquier producto, bajo el precio.
        </p>
      ) : (
        <SettingsGroup>
          {alerts.map((alert) => (
            <div
              key={alert.product.id}
              className={cn(
                "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-opacity sm:flex-nowrap sm:px-5",
                removingId === alert.product.id && "opacity-50",
              )}
            >
              <Link
                to={`/producto/${alert.product.slug}`}
                className="group/product flex min-w-0 flex-1 basis-56 items-center gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-white">
                  {alert.product.imageUrl ? (
                    <img src={alert.product.imageUrl} alt="" loading="lazy" className="size-full object-contain p-1" />
                  ) : (
                    <IconPhotoOff className="size-5 text-black/20" stroke={1.25} />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-foreground underline-offset-2 group-hover/product:underline">
                    {alert.product.name}
                  </span>
                  <span className={cn("block text-sm", reached(alert) ? "text-success" : "text-muted-foreground")}>
                    {status(alert)}
                  </span>
                </span>
              </Link>
              <dl className="flex gap-5 text-right tabular-nums">
                <div className="w-20">
                  <dt className="text-muted-foreground text-paragraph-xs">Tu precio</dt>
                  <dd className="text-foreground text-label-sm">{formatCLP(alert.targetPrice)}</dd>
                </div>
                <div className="w-20">
                  <dt className="text-muted-foreground text-paragraph-xs">Hoy</dt>
                  <dd className="text-foreground text-label-sm">
                    {alert.product.bestPrice === null ? "Sin stock" : formatCLP(alert.product.bestPrice)}
                  </dd>
                </div>
              </dl>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto hover:text-destructive sm:ml-0"
                disabled={removingId === alert.product.id}
                aria-label={`Quitar la alerta de ${alert.product.name}`}
                onClick={() => onRemove(alert)}
              >
                <IconTrash className="size-4" />
              </Button>
            </div>
          ))}
        </SettingsGroup>
      )}
    </SettingsSection>
  );
}
