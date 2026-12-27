import { MAX_ACTIVE_FILTER_ALERTS, MAX_ACTIVE_PRICE_ALERTS, MAX_PRICE_ALERT_TARGET } from "@framerate/contracts";
import { IconBell, IconBellCheck, IconLoader2 } from "@tabler/icons-react";
import { type FormEvent, lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";
import { useUser } from "~/features/auth/hooks/useAuth";
import { usePriceAlerts, useRemovePriceAlert, useSavePriceAlert } from "~/features/price-alerts/hooks/usePriceAlerts";
import { type AlertError, alertError } from "~/features/price-alerts/services/price-alerts";
import { Button } from "~/shared/components/primitives/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/shared/components/primitives/input-group";
import { useTranslation } from "~/shared/hooks/use-translation";
import { ApiError } from "~/shared/lib/api";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";

// Los proveedores de login (con sus logos) se descargan recién cuando alguien sin sesión pide la alerta.
const AuthProvidersList = lazy(() =>
  import("~/features/auth/components/auth-providers-list").then((m) => ({ default: m.AuthProvidersList })),
);

interface PriceAlertProps {
  productId: number;
  /** El precio con stock que la ficha destaca; null sin stock (ahí cualquier objetivo vale). */
  today: number | null;
  suggested: number;
}

/** La línea de alerta de la ficha: pide el aviso por correo cuando el producto llegue a un precio. */
export function PriceAlert({ productId, today, suggested }: PriceAlertProps) {
  const user = useUser();
  const { data } = usePriceAlerts({ enabled: !!user });
  const save = useSavePriceAlert();
  const remove = useRemovePriceAlert();
  // Una alerta cumplida ya avisó: la ficha vuelve a ofrecer crearla.
  const active = data?.alerts.find((a) => a.product.id === productId && a.notifiedAt === null);

  return (
    <PriceAlertRow
      today={today}
      suggested={suggested}
      target={active?.targetPrice ?? null}
      loggedIn={!!user}
      onSave={(targetPrice) => save.mutateAsync({ productId, targetPrice })}
      onRemove={() => remove.mutateAsync(productId)}
    />
  );
}

/** Lo que cambia en los textos según qué se sigue: un producto (la ficha) o una búsqueda (el panel de filtros). */
interface AlertCopy {
  /** Tras "Avísame si" y "Te avisamos por correo si", con precio de hoy. */
  drops: string;
  /** Lo mismo cuando hoy no hay precio. */
  returns: string;
  /** Tras "Ya tienes". */
  limit: string;
}
const PRODUCT_COPY: AlertCopy = {
  drops: "baja a",
  returns: "vuelve por",
  limit: `${MAX_ACTIVE_PRICE_ALERTS} alertas activas`,
};
export const SEARCH_COPY: AlertCopy = {
  drops: "algo de esta búsqueda baja a",
  returns: "aparece algo por",
  limit: `${MAX_ACTIVE_FILTER_ALERTS} alertas de búsqueda activas`,
};

interface PriceAlertRowProps extends Omit<PriceAlertProps, "productId"> {
  /** Objetivo de la alerta activa. */
  target: number | null;
  loggedIn: boolean;
  onSave: (target: number) => Promise<unknown>;
  onRemove: () => Promise<unknown>;
  copy?: AlertCopy;
  /** Hoy no hay precio que mirar. Por defecto, cuando `today` es null; el panel lo fija cuando aún no lo sabe. */
  returning?: boolean;
}

const grouped = (value: number) => (value ? value.toLocaleString("es-CL") : "");

// Aparte de la conexión con la API para que Storybook la muestre con datos de ejemplo.
export function PriceAlertRow({
  today,
  suggested,
  target,
  loggedIn,
  onSave,
  onRemove,
  copy = PRODUCT_COPY,
  returning = today === null,
}: PriceAlertRowProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(target ?? suggested);
  const [editing, setEditing] = useState(false);
  const [askLogin, setAskLogin] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<AlertError | null>(null);
  // La confirmación entra animada sólo cuando se acaba de guardar: al cancelar un cambio vuelve sin celebrar nada.
  const [saved, setSaved] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  // Hasta que la persona toca algo, los cambios de estado vienen de la carga: ni se animan ni mueven el foco.
  const acted = useRef(false);
  const fieldId = useId();
  const errorId = useId();
  const showForm = target === null || editing;
  const view = askLogin && !loggedIn ? "login" : showForm ? "form" : "status";

  // Al cambiar de estado el control enfocado desaparece: el foco pasa al primero del estado nuevo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: sólo reacciona al cambio de estado
  useEffect(() => {
    if (acted.current) rowRef.current?.querySelector<HTMLElement>("input, button")?.focus();
  }, [view]);

  // Mientras se guarda los botones no se deshabilitan (soltarían el foco y, si falla, habría que volver a buscarlos):
  // se marcan con aria-disabled y aquí se ignora el segundo toque.
  const run = async (action: () => Promise<unknown>) => {
    if (pending) return false;
    acted.current = true;
    setError(null);
    setPending(true);
    try {
      await action();
      return true;
    } catch (cause) {
      // La sesión venció con la ficha abierta.
      if (cause instanceof ApiError && cause.status === 401) setAskLogin(true);
      else setError(alertError(cause));
      return false;
    } finally {
      setPending(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    acted.current = true;
    if (!loggedIn) return setAskLogin(true);
    if (!(draft > 0)) return setError("empty");
    if (today !== null && draft >= today) return setError("price");
    if (draft === target) return setEditing(false);
    if (!(await run(() => onSave(draft)))) return;
    setSaved(true);
    setEditing(false);
  };

  const enter = "fade-in-0 slide-in-from-bottom-1 animate-in duration-base ease-out";

  return (
    <div ref={rowRef} aria-live="polite" className="space-y-2">
      {view === "login" ? (
        <div className={cn("space-y-3 sm:max-w-sm", acted.current && enter)}>
          <div>
            <p className="text-foreground text-label-sm">Inicia sesión para crear la alerta</p>
            <p className="text-muted-foreground text-paragraph-xs">Así sabemos a qué correo avisarte.</p>
          </div>
          <Suspense fallback={<IconLoader2 className="size-5 animate-spin text-muted-foreground" />}>
            <AuthProvidersList />
          </Suspense>
          <Button variant="ghost" size="sm" className="w-full" onClick={() => setAskLogin(false)}>
            Ahora no
          </Button>
        </div>
      ) : view === "form" ? (
        <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={fieldId}
            className="flex basis-full items-center gap-1.5 text-foreground text-label-sm sm:basis-auto"
          >
            <IconBell className="size-4 shrink-0 text-muted-foreground" />
            <span>Avísame si {returning ? copy.returns : copy.drops}</span>
          </label>
          <InputGroup className="min-w-32 flex-1 sm:w-36 sm:flex-none">
            <InputGroupAddon>$</InputGroupAddon>
            <InputGroupInput
              id={fieldId}
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="done"
              aria-invalid={error === "price" || error === "empty" || undefined}
              aria-describedby={error ? errorId : undefined}
              // readOnly y no disabled: un campo deshabilitado suelta el foco y, si el guardado falla, hay que volver a buscarlo.
              readOnly={pending}
              // El campo viene relleno: quien entra a él casi siempre quiere escribir otro precio encima.
              onFocus={(e) => e.target.select()}
              value={grouped(draft)}
              onChange={(e) => {
                // Los dígitos que sobran se ignoran: el tope es el de la API.
                setDraft(Number(e.target.value.replace(/\D/g, "").slice(0, String(MAX_PRICE_ALERT_TARGET).length)));
                setError(null);
              }}
              className="tabular-nums"
            />
          </InputGroup>
          <Button type="submit" variant="secondary" aria-disabled={pending || undefined}>
            {/* El texto queda debajo del spinner para que el botón no cambie de ancho. */}
            <span className={cn(pending && "opacity-0")}>{editing ? "Guardar" : t("create_alert")}</span>
            {pending && <IconLoader2 className="absolute size-4 animate-spin" aria-label="Guardando" />}
          </Button>
          {editing && (
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => {
                setError(null);
                setEditing(false);
              }}
            >
              {t("cancel")}
            </Button>
          )}
        </form>
      ) : (
        <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", saved && enter)}>
          <p className="flex flex-1 basis-56 items-center gap-1.5 text-foreground text-label-sm">
            <IconBellCheck
              className={cn("size-4 shrink-0 text-success", saved && "zoom-in-75 animate-in duration-base ease-out")}
            />
            <span>
              Te avisamos por correo si {returning ? copy.returns : copy.drops}{" "}
              <span className="whitespace-nowrap tabular-nums">{formatCLP(target ?? 0)}</span>
              {returning && " o menos"}
            </span>
          </p>
          <Button
            variant="ghost"
            aria-disabled={pending || undefined}
            className="aria-disabled:opacity-50"
            onClick={() => {
              if (pending) return;
              acted.current = true;
              setSaved(false);
              setDraft(target ?? suggested);
              setEditing(true);
            }}
          >
            Cambiar
          </Button>
          <Button
            variant="ghost"
            aria-disabled={pending || undefined}
            className="aria-disabled:opacity-50"
            onClick={() => {
              if (pending) return;
              // El formulario vuelve con el precio que tenía la alerta: crearla de nuevo es deshacer.
              setDraft(target ?? suggested);
              run(onRemove);
            }}
          >
            Quitar
          </Button>
        </div>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-destructive text-paragraph-xs">
          {error === "limit" ? (
            <>
              Ya tienes {copy.limit}. Quita una para crear otra.{" "}
              <Link to="/ajustes/alertas" className="underline underline-offset-2">
                Ver mis alertas
              </Link>
            </>
          ) : error === "empty" ? (
            "Escribe el precio al que quieres que te avisemos."
          ) : error === "price" ? (
            // El servidor puede rechazarlo antes de que la página sepa el precio de hoy.
            today === null ? (
              "Pon un precio menor al de hoy."
            ) : (
              `Pon un precio menor al de hoy (${formatCLP(today)}).`
            )
          ) : (
            "No pudimos guardar el cambio. Inténtalo de nuevo."
          )}
        </p>
      )}
    </div>
  );
}
