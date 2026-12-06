import { AddToQuote } from "~/features/product/components/add-to-quote";
import { formatCLP } from "~/shared/utils/format";
import { CardLink, type CardProps, cardData, DropChip, Photo, SpecLine, StockDot, TrendChip } from "./card-parts";

/** Fila: densidad, el doble de productos por pantalla; se recorre como una lista de precios. */
export function CardFila({ product, trending }: CardProps) {
  const { specs, inStock, drop, availability } = cardData(product);
  return (
    <article className="group relative flex items-center gap-3 rounded-2xl border border-border bg-card p-2.5 transition-colors hover:border-foreground/15">
      <Photo product={product} className="size-16 shrink-0 rounded-xl" imgClassName="p-1.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {product.brand && <span className="truncate text-muted-foreground text-xs">{product.brand}</span>}
          {drop ? <DropChip percent={drop.percent} /> : trending && <TrendChip />}
        </div>
        <h3
          className="line-clamp-2 font-medium text-foreground text-sm leading-snug sm:line-clamp-1"
          title={product.name}
        >
          <CardLink product={product} />
        </h3>
        <SpecLine specs={specs} className="hidden sm:flex" />
        {/* En teléfono el precio baja bajo el nombre: en columna aparte el nombre quedaba en dos palabras. */}
        <div className="mt-1 flex items-baseline gap-2 sm:hidden">
          {product.bestPrice ? (
            <span className="text-foreground text-label-md tabular-nums">{formatCLP(product.bestPrice)}</span>
          ) : (
            <span className="text-muted-foreground text-xs">Ver tiendas</span>
          )}
          <span className="inline-flex items-center gap-1.5 text-muted-foreground text-xs">
            <StockDot inStock={inStock} />
            {availability}
          </span>
        </div>
      </div>
      <div className="hidden shrink-0 flex-col items-end gap-0.5 text-right sm:flex">
        {product.bestPrice ? (
          <span className="text-foreground text-label-lg tabular-nums">{formatCLP(product.bestPrice)}</span>
        ) : (
          <span className="text-muted-foreground text-sm">Ver tiendas</span>
        )}
        <span className="inline-flex items-center gap-1.5 text-muted-foreground text-xs">
          <StockDot inStock={inStock} />
          {availability}
        </span>
      </div>
      <AddToQuote product={product} className="relative z-10 shrink-0" />
    </article>
  );
}
