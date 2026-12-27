import { CATEGORY_LABELS, CATEGORY_SLUGS, type Offer, type PricePoint, type ProductDetail } from "@framerate/contracts";
import { imageVariant } from "@framerate/kit";
import {
  IconArrowDown,
  IconArrowLeft,
  IconChevronDown,
  IconChevronRight,
  IconCopy,
  IconExternalLink,
  IconPhotoOff,
} from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useNavigation, useSearchParams } from "react-router";
import { toast } from "sonner";
import { useUser } from "~/features/auth/hooks/useAuth";
import { ReportButton } from "~/features/moderation";
import { PriceAlert } from "~/features/price-alerts/components/price-alert";
import { suggestedTarget } from "~/features/price-alerts/services/price-alerts";
import { AddToQuote } from "~/features/product/components/add-to-quote";
import { PriceHistoryPanel } from "~/features/product/components/price-history-panel";
import { ProductSpecs } from "~/features/product/components/product-specs";
import {
  type HistorySummary,
  PERIODS,
  type Period,
  periodFromParam,
  priceVerdict,
  summarizeHistory,
} from "~/features/product/utils/price-history";
import { StoreScore } from "~/features/store-reviews/components/store-score";
import { AdSlot } from "~/shared/components/ad-slot";
import { OutboundLink } from "~/shared/components/outbound-link";
import { AsyncImage } from "~/shared/components/primitives/async-image";
import { Button, buttonVariants } from "~/shared/components/primitives/button";
import { Card, CardContent } from "~/shared/components/primitives/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/shared/components/primitives/select";
import { StoreLogo } from "~/shared/components/store-logo";
import { useTranslation } from "~/shared/hooks/use-translation";
import { cameFrom, lastCategoryUrl } from "~/shared/lib/category-memory";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import { priceDrop } from "../utils/price-drop";
import { type SpecRow, specLines } from "../utils/spec-labels";
import { ConditionBadge, conditionNote } from "./condition-badge";

interface ProductViewProps {
  product: ProductDetail;
  history: PricePoint[];
  period: Period;
  /** Hora de la respuesta del loader: "visto hace" y el período se calculan igual en el servidor y al hidratar. */
  now: number;
}

/**
 * Ficha de producto: la foto y la ficha técnica a la izquierda; a la derecha el precio dice si conviene comprar hoy
 * (comparado con su historial en el período elegido) y debajo están las tiendas. Las que no tienen stock se pliegan.
 */
export function ProductView({ product, history, period, now }: ProductViewProps) {
  const user = useUser();
  const [, setSearchParams] = useSearchParams();
  const navigation = useNavigation();
  const location = useLocation();
  // En un efecto y no al renderizar: el estado del historial sobrevive a recargar y el HTML del servidor no lo tiene.
  const [cardPhoto, setCardPhoto] = useState(false);
  useEffect(() => {
    setCardPhoto((location.state as { fromCard?: boolean } | null)?.fromCard === true);
  }, [location.state]);
  const changingPeriod = navigation.state === "loading" && navigation.location?.pathname === location.pathname;

  // La API ya las ordena: primero con stock y luego por precio. Una tienda que publica el mismo producto dos veces
  // aparece una vez, con su mejor publicación; las demás quedan plegadas.
  const { offers, repeated } = onePerStore(product.offers);
  const inStock = offers.filter((o) => o.inStock);
  const outOfStock = offers.filter((o) => !o.inStock);
  // El precio destacado es el de una oferta normal si hay alguna con stock: una Tray más barata no lo fija (#253).
  const best = inStock.find((o) => (o.condition ?? "retail") === "retail") ?? offers[0];
  const bestNote = best?.inStock ? conditionNote(best.condition) : null;
  const specs = withoutRepeats([...specRows(product.attributes, product.category), ...specLines(product.specs)]);
  // El veredicto compara el precio destacado con el historial de las mismas ofertas: sin las Tray si hay normales.
  const retail = offers.filter((o) => (o.condition ?? "retail") === "retail");
  const priced = retail.some((o) => o.inStock) ? retail : offers;
  const pricedIds = new Set(priced.map((o) => o.id));
  const summary = summarizeHistory(
    history.filter((p) => pricedIds.has(p.listingId)),
    priced,
    period.days,
    now,
  );

  const choosePeriod = (key: string) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (key === PERIODS[0].key) next.delete("periodo");
        else next.set("periodo", key);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <Breadcrumb category={product.category} name={product.name} />

      {/* minmax(0,1fr) también en teléfono: si no, la columna crece hasta el texto más largo sin cortar y se sale. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-10">
        {/* Destino de la foto de la tarjeta de producto (app.css). */}
        <div
          className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-3xl bg-[var(--product-stage)] lg:col-start-1 lg:row-start-1 lg:aspect-square"
          style={{ viewTransitionName: "product-photo" }}
        >
          {/* La transición captura la ficha antes de que llegue la foto grande: sin esto, la foto de la tarjeta viajaba
              a un escenario vacío. La de 400 px ya está en caché; se quita al llegar la grande (dos con multiply oscurecen). */}
          {cardPhoto && product.imageUrl && (
            <img
              src={imageVariant(product.imageUrl, 400)}
              alt=""
              aria-hidden
              className="absolute inset-0 size-full object-contain p-4 mix-blend-multiply"
            />
          )}
          {product.imageUrl ? (
            <AsyncImage
              src={product.imageUrl}
              alt={product.name}
              priority
              onReady={() => setCardPhoto(false)}
              className="relative size-full object-contain p-4 mix-blend-multiply"
            />
          ) : (
            <IconPhotoOff className="size-10 text-foreground/20" stroke={1.25} role="img" aria-label="Sin imagen" />
          )}
        </div>

        <div className="min-w-0 space-y-8 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <header className="space-y-2">
            {product.brand && <p className="text-muted-foreground text-sm">{product.brand}</p>}
            <h1 className="text-balance text-title-h4 text-foreground">{product.name}</h1>
          </header>

          <Card role="region" aria-label="Precio">
            <CardContent className="grid gap-5 pt-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
              {best?.inStock ? (
                <div>
                  <p className="text-muted-foreground text-paragraph-xs">Mejor precio hoy, en {best.store.name}</p>
                  <p className="flex flex-wrap items-center gap-2 text-title-h3 text-foreground tabular-nums">
                    {formatCLP(best.priceCash)}
                    <ConditionBadge condition={best.condition} />
                  </p>
                  {bestNote ? (
                    // La columna es `auto`: sin tope, el aviso la ensancha y aplasta el historial de al lado.
                    <p className="max-w-xs text-pretty text-muted-foreground text-paragraph-xs">
                      No hay ofertas normales con stock. {bestNote.note}
                    </p>
                  ) : (
                    <PriceDropLine price={best.priceCash} reference={product.referencePrice} />
                  )}
                  <p className="text-muted-foreground text-paragraph-sm tabular-nums">
                    Con transferencia
                    {product.bestCardPrice !== null && product.bestCardPrice > best.priceCash && (
                      <span className="block">Con tarjeta desde {formatCLP(product.bestCardPrice)}</span>
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-title-h5 text-foreground">Sin stock por ahora</p>
                  {best && (
                    <p className="text-muted-foreground text-sm">
                      Ninguna tienda lo tiene disponible. El último precio fue {formatCLP(best.priceCash)} en{" "}
                      {best.store.name}.
                    </p>
                  )}
                </div>
              )}

              {best?.inStock &&
                (summary ? (
                  <PriceContext
                    today={best.priceCash}
                    summary={summary}
                    period={period}
                    onPeriod={choosePeriod}
                    busy={changingPeriod}
                  />
                ) : (
                  <p className="text-muted-foreground text-paragraph-sm sm:pb-1">
                    {history.length > 0
                      ? `Lo seguimos desde el ${shortDate(history[0]?.observedAt ?? "")}. Con una semana de datos te vamos a decir si es buen precio.`
                      : "Todavía no tenemos historial para decirte si es buen precio. Lo empezamos a seguir hoy."}
                  </p>
                ))}

              {best && (
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <OutboundLink
                    href={best.url}
                    source="product_details_hero"
                    listingId={String(best.id)}
                    productId={String(product.id)}
                    className={cn(
                      buttonVariants({ variant: best.inStock ? "default" : "secondary", size: "lg" }),
                      "flex-1 sm:flex-none",
                    )}
                  >
                    {best.inStock ? `Ir a ${best.store.name}` : `Ver en ${best.store.name}`}
                    <IconExternalLink className="size-4" />
                  </OutboundLink>
                  <AddToQuote product={product} label="long" className="h-10 flex-1 sm:flex-none" />
                </div>
              )}

              {best && (
                <div className="border-border border-t pt-4 sm:col-span-2">
                  <PriceAlert
                    productId={product.id}
                    today={best.inStock ? best.priceCash : null}
                    suggested={best.inStock ? suggestedTarget(best.priceCash, summary?.min ?? null) : best.priceCash}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <section className="space-y-3">
            <h2 className="text-foreground text-label-lg">
              {inStock.length > 0 ? (
                <>
                  {inStock.length === 1 ? "1 tienda con stock" : `${inStock.length} tiendas con stock`}
                  {outOfStock.length > 0 && (
                    <span className="text-muted-foreground text-paragraph-sm"> y {outOfStock.length} sin stock</span>
                  )}
                </>
              ) : (
                "Dónde comprarlo"
              )}
            </h2>
            {inStock.length > 0 && (
              <StoreTable offers={inStock} productId={product.id} now={now} compare={inStock.length > 1} />
            )}
            {outOfStock.length > 0 && (
              <details open={inStock.length === 0} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 py-1 text-muted-foreground text-sm hover:text-foreground">
                  <IconChevronDown className="size-4 transition-transform group-open:rotate-180" />
                  {outOfStock.length === 1
                    ? `1 tienda sin stock (${outOfStock[0]?.store.name})`
                    : `${outOfStock.length} tiendas sin stock`}
                </summary>
                <StoreTable offers={outOfStock} productId={product.id} now={now} className="mt-2" />
              </details>
            )}
            {repeated.length > 0 && (
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 py-1 text-muted-foreground text-sm hover:text-foreground">
                  <IconChevronDown className="size-4 transition-transform group-open:rotate-180" />
                  {repeated.length === 1
                    ? `1 publicación repetida (${repeated[0]?.store.name} lo publica dos veces)`
                    : `${repeated.length} publicaciones repetidas de las mismas tiendas`}
                </summary>
                <StoreTable offers={repeated} productId={product.id} now={now} className="mt-2" />
              </details>
            )}
            {offers.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Ninguna tienda lo publica ahora. Dejamos la página con su historial por si vuelve.
              </p>
            )}
            {user && (
              <ReportButton
                targetType="product"
                targetId={String(product.id)}
                contextLabel={product.name}
                label="Reportar un error en este producto"
                className="mt-2 text-xs"
              />
            )}
          </section>

          {history.length > 0 && (
            <section
              aria-busy={changingPeriod}
              className={cn("space-y-3 transition-opacity", changingPeriod && "opacity-60")}
            >
              <h2 className="text-foreground text-label-lg">Cómo se ha movido el precio</h2>
              <PriceHistoryPanel
                productName={product.name}
                history={history}
                offers={offers}
                period={period}
                now={now}
                onPeriod={choosePeriod}
              />
            </section>
          )}
        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          <ProductSpecs product={product} specs={specs} />
        </div>

        {/* Bajo la ficha técnica: en teléfono queda después de precio y tiendas, que es lo que se viene a ver. En
            escritorio el anuncio ocupa el hueco que deja la columna izquierda junto a las tiendas y el historial. */}
        <div className="lg:col-start-1 lg:row-start-3">
          <AdSlot slot="5052860512" className="h-[250px]" />
        </div>
      </div>
    </div>
  );
}

/** Veredicto y barra entre el mínimo y el máximo del período, con la marca de hoy y el selector de período. */
function PriceContext({
  today,
  summary,
  period,
  onPeriod,
  busy,
}: {
  today: number;
  summary: HistorySummary;
  period: Period;
  onPeriod: (key: string) => void;
  busy: boolean;
}) {
  const verdict = priceVerdict(today, summary);
  const span = summary.max - summary.min;
  const at = span > 0 ? Math.min(1, Math.max(0, (today - summary.min) / span)) : 0.5;
  return (
    <div aria-busy={busy} className={cn("space-y-3 transition-opacity sm:pb-1", busy && "opacity-60")}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-label-xs",
            verdict.tone === "good" && "bg-success/12 text-success",
            verdict.tone === "neutral" && "bg-foreground/[0.06] text-foreground",
            verdict.tone === "bad" && "bg-destructive/12 text-destructive",
          )}
        >
          {verdict.label}
        </span>
        {/* Si el producto se sigue hace menos que el período, se dice desde cuándo: si no, cambiar a 12 meses
            parecería no hacer nada. */}
        <span className="order-last basis-full text-muted-foreground text-paragraph-xs">
          {summary.coversPeriod ? `Comparado con ${period.text}.` : `Con datos desde el ${shortDate(summary.since)}.`}
        </span>
        <Select value={period.key} onValueChange={(value) => onPeriod(value as string)}>
          <SelectTrigger size="sm" aria-label="Período para comparar" className="ml-auto">
            <SelectValue>{(value: string) => periodFromParam(value).label}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((p) => (
              <SelectItem key={p.key} value={p.key}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <div className="relative h-1.5 rounded-full bg-gradient-to-r from-success/60 via-foreground/15 to-destructive/60">
          <span
            className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2 size-3.5 rounded-full border-2 border-card bg-foreground shadow-[0_1px_2px_rgb(0_0_0/0.2)]"
            style={{ left: `${at * 100}%` }}
            title={`Hoy ${formatCLP(today)}`}
          />
        </div>
        <div className="flex justify-between text-muted-foreground text-paragraph-xs tabular-nums">
          <span>Más bajo {formatCLP(summary.min)}</span>
          <span>Más alto {formatCLP(summary.max)}</span>
        </div>
      </div>
    </div>
  );
}

type PriceSort = "priceCash" | "priceCard";

/**
 * Tabla de tiendas: se ordena por transferencia o por tarjeta (quien paga en cuotas compara otra columna). Con
 * `compare`, la diferencia contra la más barata. En teléfono sólo cabe una columna de precio: la otra va debajo.
 */
function StoreTable({
  offers,
  productId,
  now,
  compare,
  className,
}: {
  offers: Offer[];
  productId: number;
  now: number;
  compare?: boolean;
  className?: string;
}) {
  const [sort, setSort] = useState<PriceSort>("priceCash");
  const rows = offers.toSorted((a, b) => a[sort] - b[sort]);
  const top = rows[0]?.[sort] ?? 0;
  const other: PriceSort = sort === "priceCash" ? "priceCard" : "priceCash";
  return (
    <Card className={cn("gap-0", className)}>
      <table className="w-full text-paragraph-sm">
        <thead>
          <tr className="border-foreground/[0.07] border-b text-left text-muted-foreground text-paragraph-xs">
            <th className="py-2.5 pl-4 font-normal">Tienda</th>
            <SortHead label="Transferencia" active={sort === "priceCash"} onClick={() => setSort("priceCash")} />
            <SortHead label="Tarjeta" active={sort === "priceCard"} onClick={() => setSort("priceCard")} />
            {compare && <th className="hidden py-2.5 pr-4 text-right font-normal sm:table-cell">Diferencia</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-foreground/[0.06]">
          {rows.map((o, i) => (
            <tr key={o.id} className="relative transition-colors hover:bg-foreground/[0.03]">
              <td className="py-2 pl-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <StoreLogo store={o.store} className={cn("size-7 rounded-md", !o.inStock && "opacity-50")} />
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <OutboundLink
                        href={o.url}
                        source="product_details_comparison"
                        listingId={String(o.id)}
                        productId={String(productId)}
                        className="block truncate text-foreground text-label-sm after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                      >
                        {o.store.name}
                      </OutboundLink>
                      {o.store.rating && <StoreScore store={o.store} link className="relative z-10" />}
                      <ConditionBadge condition={o.condition} />
                    </div>
                    {conditionNote(o.condition) && (
                      <p className="text-muted-foreground text-paragraph-xs">{conditionNote(o.condition)?.note}</p>
                    )}
                    <p className="flex gap-x-2 text-muted-foreground text-paragraph-xs">
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span
                          aria-hidden
                          className={cn(
                            "size-1.5 shrink-0 rounded-full",
                            o.inStock ? "bg-success" : "bg-foreground/25",
                          )}
                        />
                        {stockText(o)}
                      </span>
                      <span className="hidden sm:inline">{seenAgo(o.lastSeenAt, now)}</span>
                    </p>
                  </div>
                </div>
              </td>
              {(["priceCash", "priceCard"] as const).map((col) => (
                <td
                  key={col}
                  className={cn(
                    "pr-3 text-right tabular-nums",
                    col === sort
                      ? o.inStock
                        ? "text-foreground"
                        : "text-muted-foreground"
                      : "hidden text-muted-foreground sm:table-cell",
                  )}
                >
                  {formatCLP(o[col])}
                  {col === sort && (
                    <span className="block text-muted-foreground text-paragraph-xs sm:hidden">
                      {other === "priceCard" ? "Tarjeta" : "Transferencia"} {formatCLP(o[other])}
                    </span>
                  )}
                </td>
              ))}
              {compare && (
                <td className="hidden pr-4 text-right text-muted-foreground text-paragraph-xs tabular-nums sm:table-cell">
                  {i === 0 ? (
                    <span className="text-foreground">Más barata</span>
                  ) : o[sort] > top ? (
                    `+${formatCLP(o[sort] - top)}`
                  ) : null}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function SortHead({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <th
      className={cn("py-1.5 pr-3 text-right font-normal", !active && "hidden sm:table-cell")}
      aria-sort={active ? "ascending" : "none"}
    >
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-foreground/[0.05]",
          active && "text-foreground",
        )}
      >
        {label}
        <IconArrowDown className={cn("size-3 transition-opacity", active ? "opacity-100" : "opacity-0")} />
      </button>
    </th>
  );
}

/** Página actual de la miga: tocar el nombre o su ícono copia el enlace y avisa como el "Copiar enlace" de las cotizaciones. */
function CopyCrumb({ name }: { name: string }) {
  const { t } = useTranslation();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      return;
    }
    toast.success(t("link_copied"));
  };
  return (
    <button
      type="button"
      aria-current="page"
      aria-label={`${name}, copiar enlace`}
      onClick={copy}
      className="group flex min-w-0 cursor-pointer items-center gap-1.5 rounded-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span title={name} className="min-w-0 truncate">
        {name}
      </span>
      <span className="grid size-5 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors group-hover:bg-secondary/60 group-hover:text-foreground">
        <IconCopy className="size-3.5" />
      </span>
    </button>
  );
}

function Breadcrumb({ category, name }: { category: ProductDetail["category"]; name: string }) {
  const navigate = useNavigate();
  const slug = CATEGORY_SLUGS[category];
  // Igual en servidor y en el primer render del cliente; ya montado, la última lista vista con sus filtros.
  const [href, setHref] = useState(`/categoria/${slug}`);
  useEffect(() => setHref(lastCategoryUrl(slug) ?? `/categoria/${slug}`), [slug]);
  return (
    <nav aria-label="Migas" className="flex items-center gap-1.5 text-muted-foreground text-xs">
      <Button
        variant="outline"
        size="icon-sm"
        aria-label="Volver atrás"
        // Con historial es "atrás"; si la ficha se abrió directa, lleva a la lista de su categoría.
        onClick={() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(href))}
        className="mr-1 rounded-full"
      >
        <IconArrowLeft className="size-3.5" />
      </Button>
      <Link to="/" className="shrink-0 hover:text-foreground">
        Inicio
      </Link>
      <IconChevronRight className="size-3 shrink-0" />
      <Link
        to={href}
        onClick={(e) => {
          // Con Ctrl, Cmd o Mays, o con otro botón, el enlace abre aparte como siempre.
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          // Si veníamos de esa lista, es volver atrás: mismos filtros y mismo scroll.
          if (cameFrom(href)) {
            e.preventDefault();
            navigate(-1);
          }
        }}
        className="shrink-0 hover:text-foreground"
      >
        {CATEGORY_LABELS[category]}
      </Link>
      <IconChevronRight className="size-3 shrink-0" />
      <CopyCrumb name={name} />
    </nav>
  );
}

const relative = new Intl.RelativeTimeFormat("es-CL", { numeric: "auto" });

/** La primera publicación de cada tienda en el orden de la API (con stock y más barata primero); el resto, aparte. */
function onePerStore(all: Offer[]): { offers: Offer[]; repeated: Offer[] } {
  const seen = new Set<string>();
  const offers: Offer[] = [];
  const repeated: Offer[] = [];
  for (const o of all) {
    if (seen.has(o.store.slug)) repeated.push(o);
    else {
      seen.add(o.store.slug);
      offers.push(o);
    }
  }
  return { offers, repeated };
}

function seenAgo(iso: string, now: number) {
  const minutes = Math.max(1, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return relative.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  return hours < 24 ? relative.format(-hours, "hour") : relative.format(-Math.round(hours / 24), "day");
}

function stockText(o: Offer) {
  if (!o.inStock) return "Sin stock";
  return o.stockQuantity && o.stockQuantity <= 5 ? `Quedan ${o.stockQuantity}` : "Con stock";
}

const shortDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-CL", { day: "numeric", month: "long" });

const SPEC_LABELS: Record<string, string> = {
  chipset: "Chipset",
  vram: "Memoria",
  capacity: "Capacidad",
  type: "Tipo",
  speed: "Velocidad",
  interface: "Interfaz",
  rpm: "Velocidad de giro",
  formFactor: "Formato",
  wattage: "Potencia",
  efficiency: "Certificación",
  eta: "Cybenetics ETA",
  lambda: "Cybenetics LAMBDA",
  socket: "Socket",
};
const UNITS: Record<string, string> = { vram: " GB", capacity: " GB", speed: " MHz", rpm: " RPM", wattage: " W" };
const UPPER = new Set(["chipset", "type", "interface", "formFactor", "socket"]);

/** Los atributos que el matching saca del título, como filas legibles. El resto (línea, OC...) sólo le sirve al
 * matching. */
function specRows(attributes: ProductDetail["attributes"], category: ProductDetail["category"]): SpecRow[] {
  return Object.entries(attributes).flatMap(([key, value]): SpecRow[] => {
    // En una tarjeta de video el chipset es el modelo (RX 7600); así también se llama su filtro.
    const label = key === "chipset" && category === "gpu" ? "Modelo" : SPEC_LABELS[key];
    if (!label || typeof value === "boolean") return [];
    const row = (text: string) => [{ label, value: text, knowledge: false }];
    if (typeof value === "number") return row(`${value}${UNITS[key] ?? ""}`);
    if (key === "efficiency") return row(`80 Plus ${value[0]?.toUpperCase()}${value.slice(1)}`);
    return row(UPPER.has(key) ? value.toUpperCase() : `${value[0]?.toUpperCase()}${value.slice(1)}`);
  });
}

/** Lo del nombre va primero; una spec con la misma etiqueta (el socket de una CPU) no se repite. */
const withoutRepeats = (rows: SpecRow[]) => rows.filter((r, i) => rows.findIndex((o) => o.label === r.label) === i);

/** Precio habitual tachado y cuánto bajó; nada si la baja es menor al 3%. */
function PriceDropLine({ price, reference }: { price: number; reference: number | null }) {
  const drop = priceDrop(price, reference);
  if (!drop || !reference) return null;
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 text-sm tabular-nums">
      <s className="text-muted-foreground">{formatCLP(reference)}</s>
      <span className="font-medium text-emerald-700 dark:text-emerald-400">
        Bajó {formatCLP(drop.amount)} ({drop.percent}%)
      </span>
      <span className="text-muted-foreground text-xs">bajo su precio habitual</span>
    </p>
  );
}
