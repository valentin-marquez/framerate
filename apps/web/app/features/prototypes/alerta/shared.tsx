import { IconBell, IconExternalLink, IconLoader2, IconReceipt } from "@tabler/icons-react";
import { lazy, type ReactNode, Suspense, useRef, useState } from "react";
import { Link } from "react-router";
import { Button } from "~/shared/components/primitives/button";
import { Card, CardContent } from "~/shared/components/primitives/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/shared/components/primitives/input-group";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";

const AuthProvidersList = lazy(() =>
  import("~/features/auth/components/auth-providers-list").then((m) => ({ default: m.AuthProvidersList })),
);

export const PRODUCT = "ASUS Dual Radeon RX 9060 XT 16GB";
export const TODAY = 649_990;
export const LOWEST = 589_990;
export const HIGHEST = 699_990;
export const EMAIL = "ana@correo.cl";

export const SCENARIOS = {
  normal: "Con sesión",
  visitante: "Sin sesión",
  falla: "Falla la red",
  tope: "Ya tiene 20 alertas",
} as const;
export type Scenario = keyof typeof SCENARIOS;

export type AlertError = "red" | "tope" | "precio";

export function errorText(code: AlertError) {
  if (code === "tope") return "Ya tienes 20 alertas activas. Quita una para crear otra.";
  if (code === "precio") return `Pon un precio menor al de hoy (${formatCLP(TODAY)}).`;
  return "No pudimos guardar la alerta. Inténtalo de nuevo.";
}

export interface AlertState {
  target: number | null;
  pending: boolean;
  error: AlertError | null;
  loggedIn: boolean;
  /** Resuelve `true` si quedó guardada. */
  save: (target: number) => Promise<boolean>;
  remove: () => void;
  clearError: () => void;
}

/** La API de mentira: 600 ms de espera y las respuestas de `PUT /v1/me/price-alerts/:id` según el escenario. */
/** `seed` deja enlazar un estado concreto desde la URL (`?alerta=599990&error=tope&abierto=1`). */
export function useAlert(scenario: Scenario, seed: { target: number | null; error: AlertError | null }): AlertState {
  const [target, setTarget] = useState(seed.target);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(seed.error);
  const latest = useRef(scenario);
  latest.current = scenario;

  return {
    target,
    pending,
    error,
    loggedIn: scenario !== "visitante",
    clearError: () => setError(null),
    remove: () => setTarget(null),
    save: async (next) => {
      if (!(next > 0) || next >= TODAY) {
        setError("precio");
        return false;
      }
      setError(null);
      setPending(true);
      await new Promise((r) => setTimeout(r, 600));
      setPending(false);
      const failure = latest.current === "falla" ? "red" : latest.current === "tope" && target === null ? "tope" : null;
      if (failure) {
        setError(failure);
        return false;
      }
      setTarget(next);
      return true;
    },
  };
}

const digits = (text: string) => Number(text.replace(/\D/g, ""));
const grouped = (value: number) => (value ? value.toLocaleString("es-CL") : "");

/** Campo de precio en pesos: agrupa los miles mientras se escribe. */
export function PriceField({
  value,
  onChange,
  invalid,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "value" | "onChange"> & {
  value: number;
  onChange: (value: number) => void;
  invalid?: boolean;
}) {
  return (
    <InputGroup className={className}>
      <InputGroupAddon>$</InputGroupAddon>
      <InputGroupInput
        inputMode="numeric"
        autoComplete="off"
        aria-label="Precio objetivo"
        aria-invalid={invalid || undefined}
        value={grouped(value)}
        onChange={(e) => onChange(digits(e.target.value))}
        className="tabular-nums"
        {...props}
      />
    </InputGroup>
  );
}

/** Botón que no cambia de ancho mientras espera: el texto queda debajo del spinner. */
export function SubmitButton({
  pending,
  children,
  ...props
}: React.ComponentProps<typeof Button> & { pending: boolean }) {
  return (
    <Button type="submit" disabled={pending} {...props}>
      <span className={cn("inline-flex items-center gap-[inherit]", pending && "opacity-0")}>{children}</span>
      {pending && <IconLoader2 className="absolute size-4 animate-spin" aria-label="Guardando" />}
    </Button>
  );
}

export function ErrorLine({ error, className }: { error: AlertError | null; className?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className={cn("text-destructive text-paragraph-xs", className)}>
      {errorText(error)}{" "}
      {error === "tope" && (
        <Link to="/ajustes/alertas" className="underline underline-offset-2">
          Ver mis alertas
        </Link>
      )}
    </p>
  );
}

const position = (price: number) => Math.min(1, Math.max(0, (price - LOWEST) / (HIGHEST - LOWEST))) * 100;

/** La tarjeta de precio de la ficha, con los huecos donde cada variante pone su control. */
export function PriceCard({
  actions,
  below,
  marker,
}: {
  actions?: ReactNode;
  below?: ReactNode;
  /** Precio objetivo a marcar sobre la barra del período. */
  marker?: number | null;
}) {
  return (
    <Card role="region" aria-label="Precio">
      <CardContent className="grid gap-5 pt-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
        <div>
          <p className="text-muted-foreground text-paragraph-xs">Mejor precio hoy, en SP Digital</p>
          <p className="text-foreground text-title-h3 tabular-nums">{formatCLP(TODAY)}</p>
          <p className="text-muted-foreground text-paragraph-sm">Con transferencia</p>
        </div>
        <div className="space-y-3 sm:pb-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5 text-foreground text-label-xs">
              Precio normal
            </span>
            <span className="order-last basis-full text-muted-foreground text-paragraph-xs">
              Comparado con los últimos 3 meses.
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="relative h-1.5 rounded-full bg-gradient-to-r from-success/60 via-foreground/15 to-destructive/60">
              <span
                className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2 size-3.5 rounded-full border-2 border-card bg-foreground"
                style={{ left: `${position(TODAY)}%` }}
              />
              {marker != null && (
                // Dos capas: la de afuera ubica y la de adentro anima, para que la entrada no pise el translate.
                <span
                  key={marker}
                  title={`Tu alerta: ${formatCLP(marker)}`}
                  className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2"
                  style={{ left: `${position(marker)}%` }}
                >
                  <span className="zoom-in-50 fade-in-0 flex size-5 animate-in items-center justify-center rounded-full border-2 border-card bg-success text-success-foreground duration-base ease-out">
                    <IconBell className="size-3" />
                  </span>
                </span>
              )}
            </div>
            <div className="flex justify-between text-muted-foreground text-paragraph-xs tabular-nums">
              <span>Más bajo {formatCLP(LOWEST)}</span>
              <span>Más alto {formatCLP(HIGHEST)}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button size="lg" className="flex-1 sm:flex-none">
            Ir a SP Digital
            <IconExternalLink className="size-4" />
          </Button>
          <Button variant="secondary" size="lg" className="flex-1 gap-1.5 sm:flex-none">
            <IconReceipt className="size-4" />
            Agregar a cotización
          </Button>
          {actions}
        </div>
        {below && <div className="border-border border-t pt-4 sm:col-span-2">{below}</div>}
      </CardContent>
    </Card>
  );
}

export function LoginPrompt({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-3", className)}>
      <div>
        <p className="text-foreground text-label-sm">Inicia sesión para crear la alerta</p>
        <p className="text-muted-foreground text-paragraph-xs">Así sabemos a qué correo avisarte cuando baje.</p>
      </div>
      <Suspense fallback={<IconLoader2 className="size-5 animate-spin text-muted-foreground" />}>
        <AuthProvidersList />
      </Suspense>
    </div>
  );
}
