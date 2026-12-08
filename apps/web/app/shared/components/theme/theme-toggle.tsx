import { IconMoon, IconSun } from "@tabler/icons-react";
import { useFetcher } from "react-router";
import { useTheme } from "~/shared/lib/client";
import { DURATION, EASE_OUT } from "~/shared/lib/motion";
import { cn } from "~/shared/lib/utils";
import { Button } from "../primitives/button";

/**
 * El tema nuevo se revela en un círculo que crece desde el botón (View Transitions, tipo `theme`; reglas en app.css).
 * La clase del `<html>` se cambia aquí, dentro de la captura: el efecto de root.tsx llega después y deja la misma.
 * Sin View Transitions o con movimiento reducido, el cambio es seco.
 */
function revealTheme(button: HTMLElement, dark: boolean) {
  const root = document.documentElement;
  const apply = () => {
    root.classList.remove("light", "dark");
    root.classList.add(dark ? "dark" : "light");
  };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || typeof ViewTransition === "undefined" || !("types" in ViewTransition.prototype)) return apply();

  const r = button.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  // Hasta la esquina más lejana, para que el círculo cubra la ventana entera.
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const transition = document.startViewTransition({ update: apply, types: ["theme"] });
  transition.ready.then(() =>
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      {
        // Recorre la pantalla entera: duración `slow`; es el tema nuevo que entra, `ease-out`.
        duration: DURATION.slow * 1000,
        easing: `cubic-bezier(${EASE_OUT.join(",")})`,
        pseudoElement: "::view-transition-new(root)",
      },
    ),
  );
}

/**
 * Alterna claro y oscuro sin sesión: guarda la cookie con la misma ruta que Ajustes. El ícono es el del modo actual
 * (luna en oscuro, sol en claro) y sale del `<html>` por CSS, no del estado: el script del head ya fijó la clase, así no
 * cambia al hidratar con el tema del sistema.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const fetcher = useFetcher({ key: "theme-fetcher" });
  const dark = useTheme() === "dark";
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Cambiar entre tema claro y oscuro"
      className={cn("shrink-0 rounded-xl border-border/60", className)}
      onClick={(e) => {
        revealTheme(e.currentTarget, !dark);
        fetcher.submit({ theme: dark ? "light" : "dark" }, { method: "post", action: "/theme-switcher" });
      }}
    >
      <IconMoon className="hidden size-[18px] dark:block" />
      <IconSun className="size-[18px] dark:hidden" />
    </Button>
  );
}
