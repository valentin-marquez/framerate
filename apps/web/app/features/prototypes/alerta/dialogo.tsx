import { IconBell, IconBellCheck, IconX } from "@tabler/icons-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Button } from "~/shared/components/primitives/button";
import { cn } from "~/shared/lib/utils";
import { formatCLP } from "~/shared/utils/format";
import {
  type AlertState,
  EMAIL,
  ErrorLine,
  errorText,
  LOWEST,
  LoginPrompt,
  PRODUCT,
  PriceCard,
  PriceField,
  SubmitButton,
  TODAY,
} from "./shared";

const SUGGESTIONS = [
  { label: "5 % menos", price: Math.round((TODAY * 0.95) / 10) * 10 },
  { label: "Más bajo en 3 meses", price: LOWEST },
];

/** Un tercer botón que abre el diálogo de siempre; al cerrar, un aviso con deshacer confirma lo que pasó. */
export function Dialogo({ alert, open }: { alert: AlertState; open: boolean }) {
  // "closing" mantiene el diálogo montado mientras anima la salida.
  const [phase, setPhase] = useState<"closed" | "open" | "closing">("closed");
  // En un efecto: el portal del diálogo no existe en el servidor.
  useEffect(() => {
    if (open) setPhase("open");
  }, [open]);

  return (
    <>
      <PriceCard
        actions={
          <Button
            variant="secondary"
            size="lg"
            className="flex-1 gap-1.5 sm:flex-none"
            onClick={() => setPhase("open")}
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
      />
      {phase !== "closed" && (
        <AlertDialog
          alert={alert}
          closing={phase === "closing"}
          onClose={() => setPhase((p) => (p === "open" ? "closing" : p))}
          onClosed={() => setPhase("closed")}
        />
      )}
    </>
  );
}

function AlertDialog({
  alert,
  closing,
  onClose,
  onClosed,
}: {
  alert: AlertState;
  closing: boolean;
  onClose: () => void;
  onClosed: () => void;
}) {
  const previous = alert.target;
  const [draft, setDraft] = useState(previous ?? LOWEST);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const fieldId = useId();

  useEffect(() => {
    dialogRef.current?.showModal();
    dialogRef.current?.querySelector("input")?.select();
  }, []);

  const undo = (to: number | null) => ({
    label: "Deshacer",
    onClick: () => {
      if (to === null) alert.remove();
      else alert.save(to).then((ok) => ok || toast.error(errorText("red")));
    },
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!(await alert.save(draft))) return;
    onClose();
    toast.success(previous === null ? "Alerta creada" : "Alerta actualizada", {
      description: `Te escribimos a ${EMAIL} cuando baje de ${formatCLP(draft)}.`,
      action: undo(previous),
    });
  };

  const remove = () => {
    alert.remove();
    onClose();
    toast("Alerta quitada", { action: undo(previous) });
  };

  const close = () => {
    alert.clearError();
    onClose();
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none items-center justify-center border-0 bg-transparent p-4 backdrop:bg-transparent open:flex"
    >
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 bg-black/50 fill-mode-forwards ease-out",
          closing ? "fade-out-0 animate-out duration-fast" : "fade-in-0 animate-in duration-base",
        )}
        onClick={close}
      />
      <div
        className={cn(
          "relative w-full max-w-md overflow-hidden rounded-xl border border-border bg-card fill-mode-forwards ease-out",
          closing
            ? "fade-out-0 zoom-out-95 slide-out-to-bottom-2 animate-out duration-fast"
            : "fade-in-0 zoom-in-95 slide-in-from-bottom-2 animate-in duration-base",
        )}
        onAnimationEnd={(e) => {
          if (e.target !== e.currentTarget || !closing) return;
          dialogRef.current?.close();
          onClosed();
        }}
      >
        <header className="flex items-center justify-between gap-3 border-border border-b bg-muted/30 px-4 py-3">
          <div className="min-w-0">
            <h2 id={titleId} className="font-medium text-foreground text-sm">
              {previous === null ? "Crear alerta" : "Tu alerta"}
            </h2>
            <p className="mt-0.5 truncate text-muted-foreground text-xs">{PRODUCT}</p>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={close}
            className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]"
          >
            <IconX className="size-4" />
          </button>
        </header>

        {alert.loggedIn ? (
          <form onSubmit={submit} className="space-y-4 p-4">
            <div className="space-y-2">
              <label htmlFor={fieldId} className="block text-foreground text-label-sm">
                Avísame cuando baje de
              </label>
              <PriceField
                id={fieldId}
                value={draft}
                onChange={(value) => {
                  setDraft(value);
                  alert.clearError();
                }}
                invalid={alert.error === "precio"}
                disabled={alert.pending}
              />
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTIONS.map(({ label, price }) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={draft === price}
                    onClick={() => {
                      setDraft(price);
                      alert.clearError();
                    }}
                    className="cursor-pointer rounded-full border border-border px-2.5 py-1 text-label-xs text-muted-foreground transition-[color,background-color,border-color,transform] hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] aria-pressed:border-foreground/30 aria-pressed:bg-accent"
                  >
                    {label} <span className="text-foreground tabular-nums">{formatCLP(price)}</span>
                  </button>
                ))}
              </div>
              <ErrorLine error={alert.error} />
            </div>
            <p className="text-muted-foreground text-paragraph-xs">
              Hoy está a {formatCLP(TODAY)}. Te escribimos una vez a {EMAIL} cuando llegue a ese precio.
            </p>
            <div className="flex flex-col gap-2">
              <SubmitButton pending={alert.pending} className="w-full">
                {previous === null ? "Crear alerta" : "Guardar cambios"}
              </SubmitButton>
              {previous !== null && (
                <Button type="button" variant="ghost" className="w-full" disabled={alert.pending} onClick={remove}>
                  Quitar alerta
                </Button>
              )}
            </div>
          </form>
        ) : (
          <LoginPrompt className="p-4" />
        )}
      </div>
    </dialog>,
    document.body,
  );
}
