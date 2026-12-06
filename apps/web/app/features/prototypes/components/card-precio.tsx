import { AddToQuote } from "~/features/product/components/add-to-quote";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import { CardLink, type CardProps, cardData, Photo, SpecLine, StockDot, TrendChip } from "./card-parts";

/** Precio primero: es un comparador, la cifra es lo que se compara; el producto la acompaña. */
export function CardPrecio({ product, trending }: CardProps) {
  const { specs, inStock, drop, availability, cardPrice } = cardData(product);
  return (
    <article className="group relative flex h-full flex-col rounded-3xl border border-border bg-card p-4 transition-colors hover:border-foreground/15">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {product.bestPrice ? (
            <span className="block text-foreground text-title-h5 tabular-nums">{formatCLP(product.bestPrice)}</span>
          ) : (
            <span className="block text-muted-foreground text-title-h5">Sin stock</span>
          )}
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted-foreground text-xs">
            <span className="inline-flex items-center gap-1.5">
              <StockDot inStock={inStock} />
              {inStock ? availability : "Ver tiendas"}
            </span>
            {cardPrice && <span className="tabular-nums">Con tarjeta {formatCLP(cardPrice)}</span>}
          </span>
        </div>
        <Photo product={product} className="size-20 shrink-0 rounded-2xl" imgClassName="p-2" />
      </div>

      <div
        className={cn(
          "mt-3 flex h-7 items-center gap-2 whitespace-nowrap rounded-xl px-2.5 text-xs",
          drop ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-secondary/60 text-muted-foreground",
        )}
      >
        {drop && product.referencePrice ? (
          <>
            <span className="truncate font-medium tabular-nums">Ahorras {formatCLP(drop.amount)}</span>
            <span className="ml-auto shrink-0 tabular-nums opacity-70">{drop.percent}% menos</span>
          </>
        ) : trending ? (
          <TrendChip />
        ) : (
          <span>Precio estable</span>
        )}
      </div>

      <div className="mt-3 flex flex-1 flex-col gap-0.5 border-border border-t pt-3">
        {product.brand && <span className="truncate text-muted-foreground text-xs">{product.brand}</span>}
        <h3 className="line-clamp-2 font-medium text-foreground text-sm leading-snug">
          <CardLink product={product} />
        </h3>
        <SpecLine specs={specs} />
        <div className="mt-auto flex justify-end pt-3">
          <AddToQuote product={product} label="short" className="relative z-10" />
        </div>
      </div>
    </article>
  );
}
