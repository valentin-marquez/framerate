import { AddToQuote } from "~/features/product/components/add-to-quote";
import { formatCLP } from "~/shared/utils/format";
import { CardLink, type CardProps, cardData, DropChip, Photo, SpecLine, StockDot, TrendChip } from "./card-parts";

/** Vitrina: la foto manda, arriba y grande; dos por fila en teléfono. */
export function CardVitrina({ product, trending }: CardProps) {
  const { specs, inStock, drop, availability } = cardData(product);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card transition-colors hover:border-foreground/15">
      <div className="relative">
        <Photo product={product} className="aspect-[4/3]" imgClassName="p-5" />
        <div className="absolute top-2.5 left-2.5 flex gap-1.5">
          {drop ? <DropChip percent={drop.percent} /> : trending && <TrendChip />}
        </div>
        <div className="absolute right-2 bottom-2 z-10">
          <AddToQuote product={product} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3 pt-2.5">
        <span className="h-4 truncate text-muted-foreground text-xs">{product.brand}</span>
        <h3 className="line-clamp-2 min-h-[2.75em] font-medium text-foreground text-sm leading-snug">
          <CardLink product={product} />
        </h3>
        <SpecLine specs={specs} />
        <div className="mt-auto pt-2">
          <div className="flex flex-wrap items-baseline gap-x-2">
            {product.bestPrice ? (
              <span className="text-foreground text-title-h6 tabular-nums">{formatCLP(product.bestPrice)}</span>
            ) : (
              <span className="text-muted-foreground text-sm">Ver tiendas</span>
            )}
            {drop && product.referencePrice && (
              <s className="text-muted-foreground text-xs tabular-nums">{formatCLP(product.referencePrice)}</s>
            )}
          </div>
          <span className="mt-0.5 inline-flex items-center gap-1.5 text-muted-foreground text-xs">
            <StockDot inStock={inStock} />
            {availability}
          </span>
        </div>
      </div>
    </article>
  );
}
