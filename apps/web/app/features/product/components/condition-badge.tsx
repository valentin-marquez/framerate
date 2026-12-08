import type { OfferCondition } from "@framerate/contracts";
import { Badge } from "~/shared/components/primitives/badge";

/** Lo que cambia respecto de la versión normal (#253). `retail` no lleva aviso. */
const CONDITIONS: Record<Exclude<OfferCondition, "retail">, { label: string; note: string }> = {
  tray: { label: "Sin caja", note: "Viene sin caja ni disipador y la garantía la da la tienda." },
  oem: { label: "OEM", note: "Viene sin empaque de venta y la garantía la da la tienda." },
  open_box: { label: "Open box", note: "Caja abierta: revisa con la tienda qué incluye." },
  refurbished: { label: "Reacondicionado", note: "Reacondicionado: revisa la garantía con la tienda." },
  used: { label: "Usado", note: "Producto usado." },
};

export function conditionNote(condition: OfferCondition | null | undefined) {
  return condition && condition !== "retail" ? CONDITIONS[condition] : null;
}

export function ConditionBadge({
  condition,
  className,
}: {
  condition: OfferCondition | null | undefined;
  className?: string;
}) {
  const info = conditionNote(condition);
  if (!info) return null;
  return (
    <Badge variant="warn" title={info.note} className={className}>
      {info.label}
    </Badge>
  );
}
