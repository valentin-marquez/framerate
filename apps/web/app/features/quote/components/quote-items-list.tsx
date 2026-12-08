import {
  CATEGORIES,
  CATEGORY_SLUGS,
  HIDDEN_CATEGORIES,
  isAdditiveSlot,
  QUOTE_SLOT_LABELS,
  QUOTE_SLOTS,
  type QuoteCondenseOption,
  type QuoteDetail,
  type QuoteSlot,
  SLOT_BY_CATEGORY,
} from "@framerate/contracts";
import { IconAlertTriangle, IconPlus, IconTag } from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { useQuoteInteractionStore } from "~/features/quote/store/quote-interaction";
import { Badge } from "~/shared/components/primitives/badge";
import { Button } from "~/shared/components/primitives/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/shared/components/primitives/card";
import { Dialog, DialogContent, DialogTitle } from "~/shared/components/primitives/dialog";
import { StoreLogo } from "~/shared/components/store-logo";
import { useTranslation } from "~/shared/hooks/use-translation";
import { enterClass, enterStyle } from "~/shared/lib/initial-load";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import { CondenseStoresDialog } from "./condense-stores-dialog";
import { issuesOf } from "./quote-compatibility";
import { type ItemHandlers, lineCash, QuoteItemDetail, QuoteThumb } from "./quote-item-detail";

interface QuoteItemsListProps extends ItemHandlers {
  quote: Pick<QuoteDetail, "id" | "name" | "items" | "totals" | "compatibility">;
  isOwner: boolean;
  /** El resumen (total y acciones): va arriba de la columna derecha, sobre el componente abierto. */
  summary: ReactNode;
  /** Vuelve al mejor precio todos los ítems con la tienda fijada a mano. */
  onChooseCheapest: () => void;
  /** Aplica el plan de comprar en menos tiendas que muestra el panel "Condensar tiendas". */
  onCondense: (option: QuoteCondenseOption) => Promise<void>;
}

/** Agregar lleva a la página de la categoría del slot (en storage, la primera: SSD): ahí se elige y se agrega. */
const categoryHref = (slot: QuoteSlot) => {
  const category = CATEGORIES.find((c) => SLOT_BY_CATEGORY[c] === slot);
  return category ? `/categoria/${CATEGORY_SLUGS[category]}` : "/buscar";
};

/** Un slot de sólo categorías ocultas no ofrece "Agregar"; lo que ya tenga se muestra igual. */
const isHiddenSlot = (slot: QuoteSlot) =>
  CATEGORIES.every((c) => SLOT_BY_CATEGORY[c] !== slot || HIDDEN_CATEGORIES.has(c));

/** Escritorio desde `lg`: ahí el componente abierto va en la columna; antes, en una hoja. */
const DESKTOP = "(min-width: 64rem)";

/** Diálogo en escritorio, hoja inferior en teléfono (mismas clases que la de condensar tiendas). */
const SHEET =
  "scrollbar-slim max-h-[85dvh] overflow-y-auto bg-card p-5 max-sm:top-auto max-sm:bottom-0 max-sm:w-full max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:zoom-in-100 max-sm:zoom-out-100 max-sm:slide-in-from-bottom-full max-sm:slide-out-to-bottom-full sm:max-w-md sm:rounded-3xl";

/**
 * Lista y componente abierto: a la izquierda una fila por componente en el orden del armado; a la derecha el resumen y,
 * debajo, el componente elegido con sus tiendas y alternativas. En teléfono el componente se abre en una hoja.
 */
export function QuoteItemsList({
  quote,
  isOwner,
  summary,
  onChooseCheapest,
  onCondense,
  ...handlers
}: QuoteItemsListProps) {
  const { t } = useTranslation();
  const setOriginQuote = useQuoteInteractionStore((s) => s.setOriginQuote);
  const { items, compatibility } = quote;
  const rows = QUOTE_SLOTS.flatMap((slot) => {
    const inSlot = items.filter((i) => i.slot === slot);
    const shown = isAdditiveSlot(slot) ? inSlot : inSlot.filter((i) => i.isSelected);
    const alternatives = inSlot.filter((i) => !shown.includes(i));
    return shown.map((item) => ({ item, alternatives, issues: issuesOf(compatibility, item.id) }));
  });
  const empty = QUOTE_SLOTS.filter((slot) => !items.some((i) => i.slot === slot) && !isHiddenSlot(slot));
  const selected = items.filter((i) => i.isSelected);
  const hasPinned = selected.some((i) => i.chosenListingId !== null);
  // Con menos de dos ítems con precio no hay nada que juntar.
  const priced = selected.filter((i) => i.offer).length;

  // Parte abierto en lo que pide atención: el primero con avisos o sin stock.
  const [picked, setPicked] = useState(
    () => (rows.find((r) => r.issues.length > 0 || !r.item.offer) ?? rows[0])?.item.id,
  );
  const [sheet, setSheet] = useState(false);
  const current = rows.find((r) => r.item.id === picked) ?? rows[0];
  const detailHandlers: ItemHandlers = {
    ...handlers,
    // La alternativa elegida pasa a ser la fila: sigue abierta en vez de saltar al primer componente.
    onSelect: (item) => {
      setPicked(item.id);
      handlers.onSelect(item);
    },
    onRemove: (item) => {
      if (item.id === current?.item.id) setSheet(false);
      handlers.onRemove(item);
    },
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <Card className={cn("max-lg:order-2", enterClass())} style={enterStyle(100)}>
        <CardHeader className="border-b [.border-b]:mb-0">
          <CardTitle className="whitespace-nowrap">
            {t("components")} <span className="text-muted-foreground tabular-nums">{rows.length}</span>
          </CardTitle>
          {(hasPinned || priced >= 2) && (
            <CardAction className="flex flex-wrap gap-1 max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-auto max-sm:justify-self-start">
              {hasPinned && (
                <Button variant="ghost" size="sm" onClick={onChooseCheapest}>
                  <IconTag />
                  {t("quote_cheapest_all")}
                </Button>
              )}
              {priced >= 2 && <CondenseStoresDialog quote={quote} onApply={onCondense} />}
            </CardAction>
          )}
        </CardHeader>
        <ul data-quote-rows className="divide-y divide-border">
          {rows.map(({ item, alternatives, issues }) => {
            const active = current?.item.id === item.id;
            const cash = lineCash(item);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPicked(item.id);
                    if (!window.matchMedia(DESKTOP).matches) setSheet(true);
                  }}
                  className={cn(
                    "relative grid w-full cursor-pointer grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-foreground/[0.03]",
                    active && "lg:bg-foreground/[0.05] lg:hover:bg-foreground/[0.05]",
                  )}
                >
                  {active && (
                    <span
                      aria-hidden
                      className="absolute inset-y-2 left-0 hidden w-0.5 rounded-full bg-foreground lg:block"
                    />
                  )}
                  <QuoteThumb item={item} />
                  <span className="min-w-0">
                    {/* Unidades y alternativas van junto al componente: en la línea del nombre le quitaban el ancho a 320 px. */}
                    <span className="flex flex-wrap items-center gap-x-1.5 text-label-xs text-muted-foreground">
                      <span className="whitespace-nowrap">{QUOTE_SLOT_LABELS[item.slot]}</span>
                      {item.quantity > 1 && (
                        <Badge variant="secondary" className="tabular-nums">
                          ×{item.quantity}
                        </Badge>
                      )}
                      {alternatives.length > 0 && (
                        <Badge variant="outline" title={`${alternatives.length} alternativas guardadas`}>
                          +{alternatives.length}
                        </Badge>
                      )}
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      {issues.length > 0 && (
                        <IconAlertTriangle
                          className={cn(
                            "size-3.5 shrink-0",
                            issues.some((c) => c.result === "incompatible") ? "text-destructive" : "text-warn",
                          )}
                          aria-label="Tiene avisos de compatibilidad"
                        />
                      )}
                      <span
                        className={cn(
                          "line-clamp-2 min-w-0 text-label-sm",
                          item.offer ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {item.product.name}
                      </span>
                    </span>
                  </span>
                  <span className="flex items-center justify-end gap-2 text-label-sm tabular-nums">
                    {item.offer && (
                      <StoreLogo store={item.offer.store} className="hidden size-5 rounded-md sm:inline-flex" />
                    )}
                    {cash !== null ? formatCLP(cash) : <Badge variant="warn">{t("out_of_stock")}</Badge>}
                  </span>
                </button>
              </li>
            );
          })}
          {!isOwner && rows.length === 0 && (
            <li className="px-4 py-10 text-center text-muted-foreground text-paragraph-sm">
              Esta cotización todavía no tiene componentes.
            </li>
          )}
        </ul>
        {isOwner && empty.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-border border-t px-4 py-3">
            <span className="text-label-xs text-muted-foreground">Sin elegir</span>
            {empty.map((slot) => (
              <Button
                key={slot}
                variant="ghost"
                size="xs"
                nativeButton={false}
                render={<Link to={categoryHref(slot)} onClick={() => setOriginQuote(quote)} />}
              >
                <IconPlus />
                {QUOTE_SLOT_LABELS[slot]}
              </Button>
            ))}
          </div>
        )}
      </Card>

      <div className={cn("space-y-4 max-lg:order-1 lg:sticky lg:top-24", enterClass())} style={enterStyle(50)}>
        {summary}
        {current && (
          <Card className="hidden lg:flex">
            {/* Al elegir otra fila el contenido se vuelve a montar y entra con un fundido corto: sin él, salta. */}
            <CardContent key={current.item.id} className="fade-in-0 animate-in duration-fast ease-out">
              <QuoteItemDetail {...current} isOwner={isOwner} dense {...detailHandlers} />
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={sheet} onOpenChange={setSheet}>
        <DialogContent className={SHEET} dragToDismiss>
          <DialogTitle className="sr-only">{current?.item.product.name}</DialogTitle>
          {current && <QuoteItemDetail {...current} isOwner={isOwner} {...detailHandlers} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
