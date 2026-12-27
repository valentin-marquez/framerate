import {
  type FilterAlert,
  filterAlertLabel,
  filterAlertPath,
  MAX_ACTIVE_FILTER_ALERTS,
  MAX_ACTIVE_PRICE_ALERTS,
  type PriceAlert,
} from "@framerate/contracts";
import { IconPhotoOff, IconTrash } from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { SettingsGroup, SettingsSection } from "~/features/settings/components/settings-parts";
import { Button } from "~/shared/components/primitives/button";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";

const timeZone = "America/Santiago";
const dayMonth = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", timeZone });
const dayMonthYear = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone });
const year = new Intl.DateTimeFormat("es-CL", { year: "numeric", timeZone });

/** "20 de diciembre"; con el año si no es el de ahora, para que un aviso viejo no parezca reciente. */
function notifiedOn(iso: string) {
  const date = new Date(iso);
  return (year.format(date) === year.format(new Date()) ? dayMonth : dayMonthYear).format(date);
}

const reached = ({ product, targetPrice, notifiedAt }: PriceAlert) =>
  notifiedAt !== null || (product.bestPrice !== null && product.bestPrice <= targetPrice);

function status({ product, targetPrice, notifiedAt, notifiedPrice }: PriceAlert) {
  if (notifiedAt) {
    return `Te avisamos el ${notifiedOn(notifiedAt)}${notifiedPrice === null ? "" : `, a ${formatCLP(notifiedPrice)}`}`;
  }
  if (product.bestPrice === null) return "Sin stock por ahora";
  // El aviso sale con la revisión de cada hora.
  if (product.bestPrice <= targetPrice) return "Ya llegó a tu precio: el correo va en camino";
  return `Faltan ${formatCLP(product.bestPrice - targetPrice)} para tu precio`;
}

/** La foto del producto; si no hay o no carga, el mismo ícono que usa la ficha. */
function Thumbnail({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-white">
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className="size-full object-contain p-1" />
      ) : (
        <IconPhotoOff className="size-5 text-black/20" stroke={1.25} />
      )}
    </span>
  );
}

const EMPTY = "rounded-3xl border border-border border-dashed px-5 py-8 text-center text-muted-foreground text-sm";

/** Una alerta de la lista, sea de producto o de búsqueda: a dónde lleva, cómo va y sus dos precios. */
function Row({
  to,
  title,
  imageUrl,
  status,
  reached,
  prices,
  removing,
  removeLabel,
  onRemove,
}: {
  to: string;
  title: string;
  imageUrl: string | null;
  status: ReactNode;
  /** Ya llegó al precio (o ya avisó): el estado va en verde. */
  reached: boolean;
  prices: Array<[label: string, value: string]>;
  removing: boolean;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-opacity sm:flex-nowrap sm:px-5",
        removing && "opacity-50",
      )}
    >
      <Link
        to={to}
        title={title}
        className="group/product flex min-w-0 flex-1 basis-56 items-center gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Thumbnail src={imageUrl} />
        <span className="min-w-0">
          <span className="line-clamp-2 font-medium text-foreground underline-offset-2 [overflow-wrap:anywhere] group-hover/product:underline">
            {title}
          </span>
          <span className={cn("block text-sm", reached ? "text-success" : "text-muted-foreground")}>{status}</span>
        </span>
      </Link>
      <dl className="flex shrink-0 gap-3 whitespace-nowrap tabular-nums sm:gap-5 sm:text-right">
        {prices.map(([label, value]) => (
          <div key={label} className="min-w-20">
            <dt className="text-muted-foreground text-paragraph-xs">{label}</dt>
            <dd className="text-foreground text-label-sm">{value}</dd>
          </div>
        ))}
      </dl>
      <Button
        variant="ghost"
        size="icon"
        className="ml-auto hover:text-destructive sm:ml-0"
        disabled={removing}
        aria-label={removeLabel}
        onClick={onRemove}
      >
        <IconTrash className="size-4" />
      </Button>
    </div>
  );
}

/** Las alertas de producto de la cuenta en ajustes: qué producto, a qué precio, cómo va hoy y quitarla. */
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
        <p className={EMPTY}>
          Todavía no tienes alertas. Se crean desde la ficha de cualquier producto, bajo el precio.
        </p>
      ) : (
        <SettingsGroup>
          {alerts.map((alert) => (
            <Row
              key={alert.product.id}
              to={`/producto/${alert.product.slug}`}
              title={alert.product.name}
              imageUrl={alert.product.imageUrl}
              status={status(alert)}
              reached={reached(alert)}
              prices={[
                ["Tu precio", formatCLP(alert.targetPrice)],
                ["Hoy", alert.product.bestPrice === null ? "Sin stock" : formatCLP(alert.product.bestPrice)],
              ]}
              removing={removingId === alert.product.id}
              removeLabel={`Quitar la alerta de ${alert.product.name}`}
              onRemove={() => onRemove(alert)}
            />
          ))}
        </SettingsGroup>
      )}
    </SettingsSection>
  );
}

function searchStatus({ cheapest, targetPrice, notifiedAt, notifiedPrice, notifiedProduct }: FilterAlert) {
  if (notifiedAt) {
    const price = notifiedPrice === null ? "" : `, a ${formatCLP(notifiedPrice)}`;
    return `Te avisamos el ${notifiedOn(notifiedAt)}${price}${notifiedProduct ? `: ${notifiedProduct.name}` : ""}`;
  }
  if (cheapest === null) return "Hoy nada con stock cumple estos filtros";
  if (cheapest.price <= targetPrice) return "Ya llegó a tu precio: el correo va en camino";
  return `Faltan ${formatCLP(cheapest.price - targetPrice)} para tu precio`;
}

/** Las alertas de búsqueda (#257): la misma fila, con la búsqueda en palabras y la foto del más barato de hoy. */
export function FilterAlertList({
  alerts,
  onRemove,
  removingId,
}: {
  alerts: FilterAlert[];
  onRemove: (alert: FilterAlert) => void;
  removingId?: number | null;
}) {
  const active = alerts.filter((a) => a.notifiedAt === null).length;

  return (
    <SettingsSection
      title="Búsquedas"
      description={`Te escribimos una vez por correo cuando lo más barato de una búsqueda llega a tu precio. ${active} de ${MAX_ACTIVE_FILTER_ALERTS} activas.`}
    >
      {alerts.length === 0 ? (
        <p className={EMPTY}>
          Todavía no sigues ninguna búsqueda. Se crean en cualquier categoría, al pie de los filtros.
        </p>
      ) : (
        <SettingsGroup>
          {alerts.map((alert) => {
            const label = filterAlertLabel(alert.category, alert.filters);
            return (
              <Row
                key={alert.id}
                to={filterAlertPath(alert.category, alert.filters)}
                title={label}
                imageUrl={alert.cheapest?.imageUrl ?? null}
                status={searchStatus(alert)}
                reached={
                  alert.notifiedAt !== null || (alert.cheapest !== null && alert.cheapest.price <= alert.targetPrice)
                }
                prices={[
                  ["Tu precio", formatCLP(alert.targetPrice)],
                  alert.notifiedAt
                    ? ["Avisó a", alert.notifiedPrice === null ? "Sin dato" : formatCLP(alert.notifiedPrice)]
                    : ["Hoy desde", alert.cheapest === null ? "Sin stock" : formatCLP(alert.cheapest.price)],
                ]}
                removing={removingId === alert.id}
                removeLabel={`Quitar la alerta de ${label}`}
                onRemove={() => onRemove(alert)}
              />
            );
          })}
        </SettingsGroup>
      )}
    </SettingsSection>
  );
}
