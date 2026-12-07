import { ProductCard } from "~/features/product/components/product-card";
import { ThemeToggle } from "~/shared/components/theme/theme-toggle";
import { cardCases, worstCardCases } from "~/shared/storybook/fixtures";
import { CardFila } from "../components/card-fila";
import { CardPrecio } from "../components/card-precio";
import { CardVitrina } from "../components/card-vitrina";
import { useVariant, VariantPicker } from "../components/variant-picker";

/** Sólo existe en desarrollo: en producción la ruta responde 404. */
export function loader() {
  if (!import.meta.env.DEV) throw new Response(null, { status: 404 });
  return null;
}

export const meta = () => [{ title: "Prototipo: tarjeta de producto" }, { name: "robots", content: "noindex" }];

const CASES = [...cardCases, worstCardCases[0], worstCardCases[1]];

const VARIANTS = [
  { name: "Actual", grid: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3", Card: ProductCard },
  { name: "Vitrina", grid: "grid-cols-2 md:grid-cols-3 xl:grid-cols-4", Card: CardVitrina },
  { name: "Precio", grid: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3", Card: CardPrecio },
  { name: "Fila", grid: "grid-cols-1 xl:grid-cols-2", Card: CardFila },
];

export default function ProductCardPrototype() {
  const [current, select] = useVariant(VARIANTS.length);
  const { grid, Card } = VARIANTS[current];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-8 pb-32">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-title-h5 text-foreground">Tarjetas de video</h1>
          <p className="text-muted-foreground text-sm">{CASES.length} productos con stock</p>
        </div>
        <ThemeToggle />
      </header>

      <div key={current} className={`grid gap-3 ${grid}`}>
        {CASES.map((c) => (
          <Card key={c.label} product={c.product} trending={c.trending} />
        ))}
      </div>

      <VariantPicker names={VARIANTS.map((v) => v.name)} current={current} onSelect={select} />
    </main>
  );
}
