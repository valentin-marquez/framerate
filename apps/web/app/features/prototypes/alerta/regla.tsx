import { IconBell, IconBellCheck } from "@tabler/icons-react";
import { type FormEvent, useRef, useState } from "react";
import { Button } from "~/shared/components/primitives/button";
import { formatCLP } from "~/shared/utils/format";
import { type AlertState, ErrorLine, LOWEST, LoginPrompt, PriceCard, SubmitButton, TODAY } from "./shared";

const STEP = 5_000;
const MAX = TODAY - STEP;
// Hasta un 30 % bajo el precio de hoy: más abajo no es una alerta, es un deseo.
const MIN = TODAY - Math.floor((TODAY * 0.3) / STEP) * STEP;
const THUMB = 20;
const lowestAt = (LOWEST - MIN) / (MAX - MIN);

/** El precio se elige arrastrando sobre una regla; la confirmación es una campana que queda sobre la barra. */
export function Regla({ alert, open: startOpen }: { alert: AlertState; open: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [draft, setDraft] = useState(alert.target ?? LOWEST);
  const [askLogin, setAskLogin] = useState(startOpen);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    alert.clearError();
    setOpen(false);
    buttonRef.current?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!alert.loggedIn) return setAskLogin(true);
    if (await alert.save(draft)) close();
  };

  return (
    <>
      <style>{RANGE_CSS}</style>
      <PriceCard
        marker={alert.target}
        actions={
          <Button
            ref={buttonRef}
            variant="secondary"
            size="lg"
            className="flex-1 gap-1.5 sm:flex-none"
            aria-expanded={open}
            onClick={() => {
              if (open) return close();
              setDraft(alert.target ?? LOWEST);
              setOpen(true);
            }}
          >
            {alert.target === null ? (
              <>
                <IconBell className="size-4" />
                Crear alerta
              </>
            ) : (
              <>
                <IconBellCheck className="size-4 text-success" />
                <span>
                  Alerta en <span className="tabular-nums">{formatCLP(alert.target)}</span>
                </span>
              </>
            )}
          </Button>
        }
        below={
          !open ? null : askLogin && !alert.loggedIn ? (
            <LoginPrompt className="fade-in-0 slide-in-from-top-1 animate-in duration-base ease-out sm:max-w-sm" />
          ) : (
            <form
              onSubmit={submit}
              className="fade-in-0 slide-in-from-top-1 animate-in space-y-3 duration-base ease-out"
            >
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-muted-foreground text-paragraph-xs">Avísame cuando baje de</p>
                  <output className="block text-foreground text-title-h4 tabular-nums">{formatCLP(draft)}</output>
                </div>
                <p className="text-right text-muted-foreground text-paragraph-xs">
                  <span className="block text-foreground text-label-sm tabular-nums">
                    {Math.round((1 - draft / TODAY) * 100)} % menos que hoy
                  </span>
                  {draft >= LOWEST ? "Ya estuvo a este precio en 3 meses" : "Nunca lo vimos tan bajo en 3 meses"}
                </p>
              </div>
              <div className="relative">
                <span
                  aria-hidden
                  className="-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute top-1/2 h-3 w-0.5 rounded-full bg-foreground/30"
                  style={{ left: `calc(${lowestAt} * (100% - ${THUMB}px) + ${THUMB / 2}px)` }}
                />
                <input
                  type="range"
                  className="alert-range"
                  // biome-ignore lint/a11y/noAutofocus: el panel se abre para mover la regla
                  autoFocus
                  min={MIN}
                  max={MAX}
                  step={STEP}
                  value={draft}
                  disabled={alert.pending}
                  onChange={(e) => {
                    setDraft(Number(e.target.value));
                    alert.clearError();
                  }}
                  aria-label="Precio objetivo"
                  aria-valuetext={formatCLP(draft)}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-muted-foreground text-paragraph-xs tabular-nums">
                <span>{formatCLP(MIN)}</span>
                <button
                  type="button"
                  onClick={() => setDraft(LOWEST)}
                  className="cursor-pointer rounded-md underline underline-offset-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Más bajo en 3 meses {formatCLP(LOWEST)}
                </button>
                <span>{formatCLP(MAX)}</span>
              </div>
              <ErrorLine error={alert.error} />
              <div className="flex flex-wrap gap-2 pt-1">
                <SubmitButton pending={alert.pending}>
                  {alert.target === null ? "Crear alerta" : "Guardar"}
                </SubmitButton>
                <Button type="button" variant="ghost" onClick={close}>
                  Cancelar
                </Button>
                {alert.target !== null && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="ml-auto"
                    disabled={alert.pending}
                    onClick={() => {
                      alert.remove();
                      close();
                    }}
                  >
                    Quitar alerta
                  </Button>
                )}
              </div>
            </form>
          )
        }
      />
      <span aria-live="polite" className="sr-only">
        {alert.target !== null && `Alerta creada en ${formatCLP(alert.target)}`}
      </span>
    </>
  );
}

const RANGE_CSS = `
.alert-range { display: block; width: 100%; height: ${THUMB}px; margin: 0; appearance: none; -webkit-appearance: none; background: transparent; cursor: pointer; touch-action: pan-y; }
.alert-range:disabled { opacity: 0.5; cursor: default; }
.alert-range::-webkit-slider-runnable-track { height: 6px; border-radius: 999px; background: color-mix(in oklab, var(--foreground) 12%, transparent); }
.alert-range::-moz-range-track { height: 6px; border-radius: 999px; background: color-mix(in oklab, var(--foreground) 12%, transparent); }
.alert-range::-webkit-slider-thumb { -webkit-appearance: none; box-sizing: border-box; width: ${THUMB}px; height: ${THUMB}px; margin-top: -7px; border: 2px solid var(--card); border-radius: 999px; background: var(--foreground); transition: transform 150ms var(--ease-out); }
.alert-range::-moz-range-thumb { box-sizing: border-box; width: ${THUMB}px; height: ${THUMB}px; border: 2px solid var(--card); border-radius: 999px; background: var(--foreground); transition: transform 150ms var(--ease-out); }
.alert-range:active::-webkit-slider-thumb { transform: scale(1.15); }
.alert-range:active::-moz-range-thumb { transform: scale(1.15); }
.alert-range:focus-visible { outline: none; }
.alert-range:focus-visible::-webkit-slider-thumb { outline: 2px solid var(--ring); outline-offset: 2px; }
.alert-range:focus-visible::-moz-range-thumb { outline: 2px solid var(--ring); outline-offset: 2px; }
`;
