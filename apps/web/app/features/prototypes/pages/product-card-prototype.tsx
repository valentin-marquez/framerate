import { useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { ProductCard } from "~/features/product/components/product-card";
import { ThemeToggle } from "~/shared/components/theme/theme-toggle";
import { cardCases, worstCardCases } from "~/shared/storybook/fixtures";
import { CardFila } from "../components/card-fila";
import { CardPrecio } from "../components/card-precio";
import { CardVitrina } from "../components/card-vitrina";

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
  const [params, setParams] = useSearchParams();
  const requested = Number(params.get("v"));
  const [current, setCurrent] = useState(requested >= 1 && requested <= VARIANTS.length ? requested - 1 : 0);
  const pickerRef = useRef<HTMLElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const select = (i: number) => {
    if (i < 0 || i >= VARIANTS.length) return;
    setCurrent(i);
    setParams({ v: String(i + 1) }, { replace: true, preventScrollReset: true });
  };

  useLayoutEffect(() => {
    const move = () => {
      const el = itemRefs.current[current];
      const hl = highlightRef.current;
      if (!el || !hl) return;
      hl.style.width = `${el.offsetWidth}px`;
      hl.style.transform = `translateX(${el.offsetLeft}px)`;
    };
    move();
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  }, [current]);

  useLayoutEffect(() => {
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => pickerRef.current?.setAttribute("data-ready", "")),
    );
    return () => cancelAnimationFrame(id);
  }, []);

  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number.parseInt(e.key, 10);
      if (n >= 1 && n <= VARIANTS.length) select(n - 1);
      else if (e.key === "ArrowRight") select((current + 1) % VARIANTS.length);
      else if (e.key === "ArrowLeft") select((current - 1 + VARIANTS.length) % VARIANTS.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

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

      <style>{PICKER_CSS}</style>
      {/* Arriba: abajo está la barra de atajos del teléfono. */}
      <nav ref={pickerRef} className="proto-picker" data-position="top" aria-label="Prototype variants">
        <span ref={highlightRef} className="proto-picker-highlight" aria-hidden="true" />
        {VARIANTS.map((v, i) => (
          <button
            key={v.name}
            type="button"
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            className="proto-picker-item"
            data-active={i === current ? "" : undefined}
            aria-current={i === current ? "true" : undefined}
            onClick={() => select(i)}
          >
            {v.name}
          </button>
        ))}
      </nav>
    </main>
  );
}

const PICKER_CSS = `
.proto-picker { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); z-index: 2147483647; display: flex; align-items: center; gap: 2px; padding: 4px; border-radius: 999px; background: rgba(10, 10, 10, 0.82); -webkit-backdrop-filter: blur(12px) saturate(1.4); backdrop-filter: blur(12px) saturate(1.4); box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08) inset, 0 8px 24px rgba(0, 0, 0, 0.24), 0 2px 6px rgba(0, 0, 0, 0.12); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-size: 13px; line-height: 1; -webkit-font-smoothing: antialiased; user-select: none; -webkit-user-select: none; }
.proto-picker-highlight { position: absolute; top: 4px; left: 0; height: 28px; border-radius: 999px; background: rgba(255, 255, 255, 0.12); }
.proto-picker[data-ready] .proto-picker-highlight { transition: transform 250ms cubic-bezier(0.23, 1, 0.32, 1), width 250ms cubic-bezier(0.23, 1, 0.32, 1); }
@media (prefers-reduced-motion: reduce) { .proto-picker[data-ready] .proto-picker-highlight { transition: none; } }
.proto-picker-item { position: relative; display: flex; align-items: center; height: 28px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; color: rgba(255, 255, 255, 0.55); font: inherit; cursor: pointer; transition: color 150ms ease-out, transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
@media (hover: hover) and (pointer: fine) { .proto-picker-item:hover { color: rgba(255, 255, 255, 0.85); } }
.proto-picker-item:active { transform: scale(0.97); }
.proto-picker-item:focus-visible { outline: 2px solid rgba(255, 255, 255, 0.4); outline-offset: 2px; }
.proto-picker-item[data-active] { color: #fff; }
.proto-picker[data-position="top"] { bottom: auto; top: 24px; }
`;
