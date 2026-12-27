import { IconBell, IconBellCheck } from "@tabler/icons-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Button } from "~/shared/components/primitives/button";
import { formatCLP } from "~/shared/utils/format";
import { type AlertState, ErrorLine, LOWEST, LoginPrompt, PriceCard, PriceField, SubmitButton } from "./shared";

/** Siempre a la vista bajo los botones; la confirmación ocurre en la misma línea, sin aviso flotante. */
export function Linea({ alert, open }: { alert: AlertState; open: boolean }) {
  const [draft, setDraft] = useState(alert.target ?? LOWEST);
  const [editing, setEditing] = useState(open);
  const [askLogin, setAskLogin] = useState(open);
  const rowRef = useRef<HTMLDivElement>(null);
  const acted = useRef(false);
  const id = useId();
  const showForm = alert.target === null || editing;

  // Al cambiar de estado el control enfocado desaparece: el foco pasa al primero del estado nuevo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: sólo reacciona al cambio de estado
  useEffect(() => {
    if (acted.current) rowRef.current?.querySelector<HTMLElement>("input, button")?.focus();
  }, [showForm]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    acted.current = true;
    if (!alert.loggedIn) return setAskLogin(true);
    if (await alert.save(draft)) setEditing(false);
  };

  return (
    <PriceCard
      below={
        <div ref={rowRef} aria-live="polite">
          {askLogin && !alert.loggedIn ? (
            <LoginPrompt className="fade-in-0 slide-in-from-bottom-1 animate-in duration-base ease-out sm:max-w-sm" />
          ) : showForm ? (
            <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
              <label htmlFor={id} className="flex items-center gap-1.5 text-foreground text-label-sm">
                <IconBell className="size-4 text-muted-foreground" />
                Avísame si baja de
              </label>
              <PriceField
                id={id}
                value={draft}
                onChange={(value) => {
                  setDraft(value);
                  alert.clearError();
                }}
                invalid={alert.error === "precio"}
                disabled={alert.pending}
                className="w-36"
              />
              <SubmitButton variant="secondary" pending={alert.pending}>
                {editing ? "Guardar" : "Crear alerta"}
              </SubmitButton>
              {editing && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    alert.clearError();
                    setEditing(false);
                  }}
                >
                  Cancelar
                </Button>
              )}
              <ErrorLine error={alert.error} className="basis-full" />
            </form>
          ) : (
            <div className="fade-in-0 slide-in-from-bottom-1 flex animate-in flex-wrap items-center gap-x-2 gap-y-1 duration-base ease-out">
              <p className="flex flex-1 basis-56 items-center gap-1.5 text-foreground text-label-sm">
                <IconBellCheck className="zoom-in-50 size-4 shrink-0 animate-in text-success duration-base ease-out" />
                <span>
                  Te avisamos por correo si baja de{" "}
                  <span className="whitespace-nowrap tabular-nums">{formatCLP(alert.target ?? 0)}</span>
                </span>
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  acted.current = true;
                  setDraft(alert.target ?? LOWEST);
                  setEditing(true);
                }}
              >
                Cambiar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  acted.current = true;
                  alert.remove();
                }}
              >
                Quitar
              </Button>
            </div>
          )}
        </div>
      }
    />
  );
}
