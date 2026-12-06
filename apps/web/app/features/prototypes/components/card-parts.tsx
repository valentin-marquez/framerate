import type { ProductSummary } from "@framerate/contracts";
import { IconPhotoOff, IconTrendingUp } from "@tabler/icons-react";
import { Link } from "react-router";
import { priceDrop } from "~/features/product/utils/price-drop";
import { getSpecsSummary } from "~/features/product/utils/specs";
import { AsyncImage } from "~/shared/components/primitives/async-image";
import { cn } from "~/shared/lib/utils";

export type CardProps = { product: ProductSummary; trending?: boolean };

export function cardData(product: ProductSummary) {
  const inStock = product.bestPrice !== null;
  const stores = product.offerCount;
  return {
    specs: getSpecsSummary(product),
    inStock,
    drop: priceDrop(product.bestPrice, product.referencePrice),
    availability: !inStock
      ? "Sin stock"
      : stores > 1
        ? `En ${stores} tiendas`
        : stores === 1
          ? "En 1 tienda"
          : "Disponible",
    cardPrice:
      product.bestPrice && product.bestCardPrice && product.bestCardPrice > product.bestPrice
        ? product.bestCardPrice
        : null,
  };
}

/** Enlace a la ficha que cubre toda la tarjeta (::after); lo interactivo va encima con z-10. */
export function CardLink({ product, className }: { product: ProductSummary; className?: string }) {
  return (
    <Link
      to={`/producto/${product.slug}`}
      prefetch="intent"
      className={cn(
        "after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring",
        className,
      )}
    >
      {product.name}
    </Link>
  );
}

export function Photo({
  product,
  className,
  imgClassName,
}: {
  product: ProductSummary;
  className?: string;
  imgClassName?: string;
}) {
  return (
    <div className={cn("relative isolate overflow-hidden bg-[var(--product-stage)]", className)}>
      {product.imageUrl ? (
        <AsyncImage
          src={product.imageUrl}
          alt={product.name}
          className={cn("absolute inset-0 size-full object-contain mix-blend-multiply", imgClassName)}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-foreground/20">
          <IconPhotoOff className="size-7" stroke={1.25} role="img" aria-label="Sin imagen" />
        </div>
      )}
    </div>
  );
}

export function DropChip({ percent }: { percent: number }) {
  return (
    <span className="shrink-0 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-label-2xs text-emerald-700 tabular-nums dark:text-emerald-400">
      Bajó {percent}%
    </span>
  );
}

export function TrendChip() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-1.5 py-0.5 text-label-2xs text-foreground">
      <IconTrendingUp className="size-3" stroke={2} />
      Tendencia
    </span>
  );
}

export function StockDot({ inStock }: { inStock: boolean }) {
  return (
    <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", inStock ? "bg-success" : "bg-foreground/25")} />
  );
}

/** Specs en una línea, separadas por espacio (sin "·"). */
export function SpecLine({ specs, className }: { specs: string[]; className?: string }) {
  if (specs.length === 0) return null;
  return (
    <p className={cn("flex gap-2 overflow-hidden whitespace-nowrap text-muted-foreground text-xs", className)}>
      {specs.map((s) => (
        <span key={s}>{s}</span>
      ))}
    </p>
  );
}
