import { type CompatCheck, type Offer, QUOTE_SLOT_LABELS, type QuoteItem } from "@framerate/contracts";
import { imageVariant } from "@framerate/kit";
import { IconExternalLink, IconMinus, IconPlus, IconTag, IconTrash } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { CategoryIcon } from "~/features/category/components/category-icon";
import { productsService } from "~/features/product/services/products";
import { StoreScore } from "~/features/store-reviews/components/store-score";
import { OutboundLink } from "~/shared/components/outbound-link";
import { Badge } from "~/shared/components/primitives/badge";
import { Button } from "~/shared/components/primitives/button";
import { ButtonGroup, ButtonGroupText } from "~/shared/components/primitives/button-group";
import { StoreLogo } from "~/shared/components/store-logo";
import { useTranslation } from "~/shared/hooks/use-translation";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import { CompatibilityIssue } from "./quote-compatibility";

export interface ItemHandlers {
  onChangeQuantity: (item: QuoteItem, quantity: number) => void;
  onRemove: (item: QuoteItem) => void;
  onSelect: (item: QuoteItem) => void;
  /** `null`: el dueño vuelve al mejor precio; quien mira vuelve a la tienda que dejó el autor. */
  onChooseOffer: (item: QuoteItem, offer: Offer | null) => void;
}

interface QuoteItemDetailProps extends ItemHandlers {
  item: QuoteItem;
  alternatives: QuoteItem[];
  issues: CompatCheck[];
  isOwner: boolean;
  /** Foto más chica, para la columna bajo el resumen. */
  dense?: boolean;
}

export const lineCash = (item: QuoteItem) => (item.offer ? item.offer.priceCash * item.quantity : null);

export function QuoteThumb({ item, className }: { item: QuoteItem; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      className={cn(
        "grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--product-stage)]",
        className,
      )}
    >
      {item.product.imageUrl && !broken ? (
        <img
          onError={() => setBroken(true)}
          src={imageVariant(item.product.imageUrl, 400)}
          alt=""
          loading="lazy"
          className={cn("size-full object-contain p-1 mix-blend-multiply", !item.offer && "opacity-50 grayscale")}
        />
      ) : (
        <CategoryIcon category={item.product.category} className="text-muted-foreground" />
      )}
    </span>
  );
}

/** Diferencia contra lo elegido, con el signo menos tipográfico. */
const delta = (n: number) => (n === 0 ? "Mismo precio" : `${n > 0 ? "+" : "−"}${formatCLP(Math.abs(n))}`);

/** El componente abierto: specs, avisos, precio y unidades, todas sus tiendas con stock y las alternativas guardadas. */
export function QuoteItemDetail({
  item,
  alternatives,
  issues,
  isOwner,
  dense,
  onChangeQuantity,
  onRemove,
  onSelect,
  onChooseOffer,
}: QuoteItemDetailProps) {
  const { t } = useTranslation();
  const { product, offer, quantity } = item;
  const cash = lineCash(item);
  const offers = useQuery({
    queryKey: ["product-offers", product.slug],
    queryFn: async () => (await productsService.getBySlug(product.slug)).offers,
    staleTime: 60_000,
  });
  const inStock = (offers.data ?? []).filter((o) => o.inStock).sort((a, b) => a.priceCash - b.priceCash);
  // El dueño que fija a mano la más barata la deja "en mejor precio": así sigue a la más barata si cambia.
  const choose = (o: Offer, i: number) => onChooseOffer(item, isOwner && i === 0 ? null : o);

  return (
    <div className="space-y-5">
      <div className="flex gap-4">
        <QuoteThumb item={item} className={dense ? "size-14 rounded-xl" : "size-20 rounded-xl"} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-label-xs text-muted-foreground">{QUOTE_SLOT_LABELS[item.slot]}</p>
          <Link
            to={`/producto/${product.slug}`}
            title="Ver el producto en Framerate"
            className="line-clamp-3 text-label-md text-foreground underline-offset-2 hover:underline"
          >
            {product.name}
          </Link>
          {item.specs.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {item.specs.map((spec) => (
                <Badge key={spec} variant="secondary" className="tabular-nums">
                  {spec}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      {issues.length > 0 && (
        <div className="space-y-1.5 rounded-xl bg-warn/10 p-3">
          {issues.map((check) => (
            <CompatibilityIssue key={check.rule} check={check} />
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p
            // Como el total: al cambiar unidades o tienda la cifra nueva entra desde abajo.
            key={cash ?? "sin-stock"}
            className="slide-in-from-bottom-1 fade-in-0 animate-in text-title-h5 tabular-nums duration-fast ease-out"
          >
            {cash !== null ? formatCLP(cash) : t("out_of_stock")}
          </p>
          {offer && (
            <p className="text-muted-foreground text-paragraph-xs tabular-nums">
              Con tarjeta {formatCLP(offer.priceCard * quantity)}
              {quantity > 1 && ` (${quantity} de ${formatCLP(offer.priceCash)})`}
            </p>
          )}
        </div>
        {isOwner ? (
          <span className="flex shrink-0 items-center gap-1">
            <ButtonGroup aria-label="Unidades">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Menos unidades"
                disabled={quantity <= 1}
                onClick={() => onChangeQuantity(item, quantity - 1)}
              >
                <IconMinus />
              </Button>
              <ButtonGroupText className="min-w-9 justify-center tabular-nums">{quantity}</ButtonGroupText>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Más unidades"
                disabled={quantity >= 99}
                onClick={() => onChangeQuantity(item, quantity + 1)}
              >
                <IconPlus />
              </Button>
            </ButtonGroup>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Quitar de la cotización"
              className="hover:text-destructive"
              onClick={() => onRemove(item)}
            >
              <IconTrash />
            </Button>
          </span>
        ) : (
          quantity > 1 && <Badge variant="secondary">{quantity} unidades</Badge>
        )}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-label-xs text-muted-foreground">
            {isOwner ? "Comprar en" : "Tiendas (lo que elijas no cambia la cotización)"}
          </p>
          {!isOwner && (
            <Button variant="link" size="xs" className="h-auto px-0" onClick={() => onChooseOffer(item, null)}>
              Volver a la del autor
            </Button>
          )}
        </div>
        {offers.isLoading && <p className="text-muted-foreground text-paragraph-xs">{t("quote_offers_loading")}</p>}
        {offers.isError && <p className="text-destructive text-paragraph-xs">{t("quote_offers_error")}</p>}
        <ul
          className={cn(
            "scrollbar-slim -mx-1 max-h-72 space-y-0.5 overflow-y-auto px-1",
            // ponytail: desde 7 tiendas la lista ya no cabe en max-h-72; el degradado avisa que sigue.
            inStock.length > 6 && "[mask-image:linear-gradient(to_bottom,black_calc(100%-2.5rem),transparent)]",
          )}
        >
          {inStock.map((o, i) => {
            const on = offer?.id === o.id;
            return (
              <li key={o.id} className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  aria-pressed={on}
                  onClick={() => choose(o, i)}
                  className={cn(
                    "h-11 min-w-0 flex-1 justify-start gap-2 px-2 text-foreground",
                    on && "bg-foreground/[0.06] hover:bg-foreground/[0.06]",
                  )}
                >
                  <StoreLogo store={o.store} className="size-6 rounded-md" />
                  <span className="grid min-w-0 flex-1 text-left">
                    <span className="truncate">{o.store.name}</span>
                    {/* "Más barato" va en la segunda línea: en la primera le quitaba el ancho al nombre de la tienda. */}
                    {i === 0 ? (
                      <span className="flex items-center gap-1 text-label-2xs text-success">
                        <IconTag className="size-3" />
                        {t("quote_cheapest_badge")}
                      </span>
                    ) : (
                      <StoreScore store={o.store} />
                    )}
                  </span>
                  <span className="tabular-nums">{formatCLP(o.priceCash)}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Ver el artículo en ${o.store.name}`}
                  nativeButton={false}
                  render={
                    <OutboundLink
                      href={o.url}
                      source="quote_item"
                      listingId={String(o.id)}
                      productId={String(product.id)}
                    />
                  }
                >
                  <IconExternalLink />
                </Button>
              </li>
            );
          })}
          {offers.isSuccess && inStock.length === 0 && (
            <li className="text-paragraph-xs text-warn">Ninguna tienda lo tiene con stock ahora.</li>
          )}
        </ul>
      </div>

      {alternatives.length > 0 && (
        <div>
          <p className="mb-2 text-label-xs text-muted-foreground">Alternativas guardadas</p>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {alternatives.map((alt) => {
              const altCash = lineCash(alt);
              const diff = altCash !== null && cash !== null ? altCash - cash : null;
              return (
                <li key={alt.id} className="flex items-center gap-2 px-3 py-2">
                  <Link
                    to={`/producto/${alt.product.slug}`}
                    title={alt.product.name}
                    className="min-w-0 flex-1 truncate text-label-xs underline-offset-2 hover:underline"
                  >
                    {alt.product.name}
                  </Link>
                  <Badge variant={diff !== null && diff < 0 ? "success" : "secondary"} className="tabular-nums">
                    {diff !== null ? delta(diff) : altCash !== null ? formatCLP(altCash) : t("out_of_stock")}
                  </Badge>
                  {isOwner && (
                    <>
                      <Button variant="outline" size="xs" onClick={() => onSelect(alt)}>
                        {t("quote_use_this")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Quitar alternativa"
                        className="hover:text-destructive"
                        onClick={() => onRemove(alt)}
                      >
                        <IconTrash />
                      </Button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
