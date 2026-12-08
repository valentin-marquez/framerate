import type { PublicQuote } from "@framerate/contracts";
import { imageVariant } from "@framerate/kit";
import { IconCpu } from "@tabler/icons-react";
import { Link } from "react-router";
import { Card } from "~/shared/components/primitives/card";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import { QuoteLikeToggle } from "./quote-like-toggle";

/** Una foto grande (la primera, casi siempre el gabinete) y dos chicas apiladas, todas sobre el fondo de producto. */
function Collage({ images }: { images: string[] }) {
  const [big, ...small] = images;
  const cell = "grid min-h-0 place-items-center overflow-hidden rounded-xl bg-[var(--product-stage)]";
  const img = "size-full object-contain mix-blend-multiply";
  return (
    <div aria-hidden className="grid aspect-[4/3] grid-cols-[2fr_1fr] grid-rows-2 gap-1 p-1">
      <div className={`${cell} row-span-2 p-2`}>
        {big ? (
          <img src={imageVariant(big, 400)} alt="" loading="lazy" className={img} />
        ) : (
          // Sin ninguna foto: el collage vacío se veía roto.
          <IconCpu className="size-8 text-muted-foreground/50" stroke={1.25} />
        )}
      </div>
      {[0, 1].map((i) => (
        <div key={i} className={`${cell} p-1.5`}>
          {small[i] && <img src={imageVariant(small[i], 400)} alt="" loading="lazy" className={img} />}
        </div>
      ))}
    </div>
  );
}

interface QuoteCardProps {
  quote: PublicQuote;
  /** En el perfil todas son del mismo autor: el pie dice sólo los componentes. */
  showAuthor?: boolean;
  /** Puesto en el ranking; sin él no lleva rótulo. */
  rank?: number;
}

/** La misma etiqueta que lleva `ProductCard` bajo el nombre (A520, MATX). */
const CHIP = "rounded-md bg-secondary px-1.5 py-0.5 text-label-2xs text-muted-foreground";

const capacity = (gb: number) => (gb >= 1000 ? `${+(gb / 1000).toFixed(1)}TB` : `${gb}GB`);

/** Etiquetas en un solo flujo: procesador, RAM, ROM, y el resto por importancia. Caben dos líneas; las demás se omiten. */
export function QuoteSpecs({ quote }: { quote: PublicQuote }) {
  const cpu = quote.highlights.filter((h) => h.category === "cpu");
  const rest = quote.highlights.filter((h) => h.category !== "cpu");
  const chips = [
    ...cpu.map((h) => ({ text: h.name, fixed: false })),
    ...(quote.ramGb ? [{ text: `RAM: ${capacity(quote.ramGb)}`, fixed: true }] : []),
    ...(quote.storageGb ? [{ text: `ROM: ${capacity(quote.storageGb)}`, fixed: true }] : []),
    ...rest.map((h) => ({ text: h.name, fixed: false })),
  ];
  // El nombre que no cabe en su línea se corta con "…"; RAM y ROM llevan su texto entero.
  return (
    <div className="flex max-h-[2.75rem] min-w-0 flex-wrap gap-1 overflow-hidden">
      {chips.map(({ text, fixed }) => (
        <span
          key={text}
          className={cn(CHIP, fixed ? "shrink-0 whitespace-nowrap tabular-nums" : "min-w-0 max-w-full truncate")}
        >
          {text}
        </span>
      ))}
    </div>
  );
}

const MEDALS = [
  "text-amber-600 dark:text-amber-400",
  "text-slate-500 dark:text-slate-300",
  "text-orange-700 dark:text-orange-500",
];

/** Cotización pública: collage, nombre, dos componentes con la RAM y el almacenamiento, y pie con total, autor y me gusta. */
export function QuoteCard({ quote, rank, showAuthor = true }: QuoteCardProps) {
  return (
    <article className="h-full w-full min-w-0">
      <Card className="group relative h-full transition-colors hover:border-foreground/15">
        <div className="relative">
          <Collage images={quote.images} />
          {rank !== undefined && (
            <span
              className={cn(
                "absolute top-2.5 left-2.5 rounded-md bg-card/90 px-1.5 py-0.5 text-label-xs tabular-nums",
                MEDALS[rank - 1] ?? "text-muted-foreground",
              )}
            >
              #{rank}
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1 px-3 pt-2 pb-3">
          <h3 className="line-clamp-2 text-label-sm text-foreground wrap-anywhere">
            {/* El enlace cubre la tarjeta (::after); el me gusta queda por encima. */}
            <Link
              to={`/cotizacion/${quote.id}`}
              prefetch="intent"
              className="after:absolute after:inset-0 after:z-[1] after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {quote.name}
            </Link>
          </h3>
          <QuoteSpecs quote={quote} />
        </div>
        {/* En teléfono, a dos columnas, el total va en su línea y debajo el autor con el me gusta: juntos se cortaba el total. */}
        <div className="mt-auto grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 border-border border-t px-3 py-2 sm:grid-cols-[auto_1fr_auto]">
          {/* Total 0: ningún componente tiene stock; "$0" se leía como gratis. */}
          {quote.totalCash > 0 ? (
            <span className="col-span-2 text-foreground text-title-h6 tabular-nums sm:col-span-1">
              {formatCLP(quote.totalCash)}
            </span>
          ) : (
            <span className="col-span-2 text-muted-foreground text-label-sm sm:col-span-1">Sin precio</span>
          )}
          <span className="min-w-0 truncate text-muted-foreground text-paragraph-xs sm:text-center">
            {showAuthor && `@${quote.author.username} con `}
            {quote.itemCount} {quote.itemCount === 1 ? "componente" : "componentes"}
          </span>
          <span className="relative z-10 shrink-0">
            <QuoteLikeToggle quote={quote} />
          </span>
        </div>
      </Card>
    </article>
  );
}
