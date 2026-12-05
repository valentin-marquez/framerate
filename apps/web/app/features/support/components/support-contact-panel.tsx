import type { CreatedTicket, CreateTicketRequest, SupportCategory } from "@framerate/contracts";
import { IconCheck, IconCircleCheck, IconLoader2, IconLogin2, IconMessageCircle, IconX } from "@tabler/icons-react";
import { domAnimation, LazyMotion, MotionConfig, m, type Transition } from "motion/react";
import { type FormEvent, useId, useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { LoginDialog } from "~/features/auth/components/login-dialog";
import { useUser } from "~/features/auth/hooks/useAuth";
import { CopyField } from "~/shared/components/copy-field";
import { Button } from "~/shared/components/primitives/button";
import { Input } from "~/shared/components/primitives/input";
import { Label } from "~/shared/components/primitives/label";
import { Textarea } from "~/shared/components/primitives/textarea";
import { ApiError } from "~/shared/lib/api";
import { DURATION, EASE_OUT } from "~/shared/lib/motion";
import { cn } from "~/shared/lib/utils";
import { CATEGORY_ICONS, CATEGORY_LABELS } from "../lib/labels";
import { SUPPORT_EMAIL, supportClient } from "../services/support";
import { TurnstileWidget } from "./turnstile-widget";

const TURNSTILE_CONFIGURED = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

// Wipe de doble onda. Dos círculos sólidos crecen desde el centro:
//   1. `bg-primary` (color del botón) — primer pulso.
//   2. `bg-card` (color base del container) — segundo pulso, tapa al primero.
// Animamos `scale` (transform → compositor) en vez de clip-path para que
// corra a 60fps sin lag. El swap de contenido ocurre con todo cubierto.
const COVER_LAYER_GAP = 0.14; // retardo de la 2ª onda respecto de la 1ª
const REVEAL_LAYER_GAP = 0.1;

const CATEGORY_HINTS: Record<SupportCategory, string> = {
  privacy: "Datos personales, ARCO",
  data_request: "Exportar o eliminar",
  abuse_report: "Contenido inapropiado",
  store_issue: "Verificación, perfil, dueños",
  bug: "Algo no funciona",
  feature: "Idea o mejora",
  other: "Cualquier otra cosa",
};

const CATEGORIES = (Object.keys(CATEGORY_HINTS) as SupportCategory[]).map((id) => ({
  id,
  label: CATEGORY_LABELS[id],
  hint: CATEGORY_HINTS[id],
  Icon: CATEGORY_ICONS[id],
}));

type ViewKind = "idle" | "form" | "done";
type WipePhase = null | "cover" | "reveal";

interface SupportContactPanelProps {
  defaultCategory?: SupportCategory;
  triggerLabel?: string;
}

// Círculo sólido del wipe. `w-[300%] aspect-square` + centrado con `m-auto`
// asegura cubrir las esquinas del rectángulo a `scale: 1`. Sólo animamos
// `scale` para mantener el trabajo en el compositor (60fps).
const WIPE_CIRCLE_CLASS = "absolute inset-0 m-auto aspect-square w-[300%] rounded-full pointer-events-none";

export function SupportContactPanel({
  defaultCategory = "privacy",
  triggerLabel = "Contactar a soporte",
}: SupportContactPanelProps) {
  const formId = useId();
  const user = useUser();
  const isAuthed = Boolean(user);

  const [view, setView] = useState<ViewKind>("idle");
  const [wipe, setWipe] = useState<WipePhase>(null);
  const pendingViewRef = useRef<ViewKind>("idle");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedTicket | null>(null);
  const [category, setCategory] = useState<SupportCategory>(defaultCategory);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const subjectInputRef = useRef<HTMLInputElement | null>(null);

  function resetFields() {
    setSubject("");
    setBody("");
    setEmail("");
    setTurnstileToken(null);
    setCategory(defaultCategory);
  }

  /** Dispara el wipe de doble onda hacia un nuevo estado. */
  function transitionTo(next: ViewKind) {
    if (wipe) return; // transición en curso
    pendingViewRef.current = next;
    setWipe("cover");
  }

  /**
   * La onda que termina última en cada fase dispara el avance:
   *  - fin de "cover" (onda 2 / card): todo está cubierto → swap de contenido
   *    y arranca "reveal".
   *  - fin de "reveal" (onda 1 / primary): el wipe terminó → limpiamos.
   */
  function onCoverLayerDone() {
    if (wipe !== "cover") return;
    const next = pendingViewRef.current;
    if (next === "idle") resetFields();
    setView(next);
    setWipe("reveal");
    if (next === "form") {
      window.setTimeout(() => {
        containerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        const target = isAuthed ? subjectInputRef.current : emailInputRef.current;
        target?.focus({ preventScroll: true });
      }, 60);
    }
  }

  function onRevealLayerDone() {
    if (wipe !== "reveal") return;
    setWipe(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || wipe) return;

    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();

    if (trimmedSubject.length < 3) {
      toast.error("El asunto necesita al menos 3 caracteres.");
      return;
    }
    if (trimmedBody.length < 10) {
      toast.error("El mensaje necesita al menos 10 caracteres.");
      return;
    }
    if (!isAuthed) {
      if (!email.trim()) {
        toast.error("Necesitamos un email para responderte.");
        return;
      }
      if (!turnstileToken) {
        toast.error("Espera a que termine la verificación anti-spam.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload: CreateTicketRequest = {
        category,
        subject: trimmedSubject,
        body: trimmedBody,
      };
      if (!isAuthed) {
        payload.email = email.trim();
        payload.turnstileToken = turnstileToken ?? undefined;
      }

      setCreated(await supportClient.create(payload));
      transitionTo("done");
    } catch (error) {
      setTurnstileResetKey((k) => k + 1);
      setTurnstileToken(null);
      const message =
        error instanceof ApiError && error.code === "support_unavailable"
          ? `El formulario no está disponible ahora. Escríbenos a ${SUPPORT_EMAIL}.`
          : error instanceof ApiError
            ? error.message
            : "No pudimos enviar tu mensaje. Inténtalo de nuevo.";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  // Sin captcha no se aceptan tickets anónimos (la API responde 503): no tiene sentido mostrar el formulario.
  if (!isAuthed && !TURNSTILE_CONFIGURED) {
    return (
      <div className="rounded-2xl border border-border/40 bg-card p-6 text-center">
        <p className="mb-4 text-sm text-muted-foreground">
          Inicia sesión para escribirle a soporte desde aquí, o escríbenos a{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-foreground underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
        <LoginDialog
          title="Inicia sesión para escribir"
          description="Con tu cuenta, tus consultas y nuestras respuestas quedan en Mis tickets."
          trigger={
            <Button type="button" size="lg" className="mx-auto px-8">
              <IconLogin2 className="size-4" />
              Iniciar sesión
            </Button>
          }
        />
      </div>
    );
  }

  const trackingPath = created?.accessToken
    ? `/soporte/${encodeURIComponent(created.id)}?t=${encodeURIComponent(created.accessToken)}`
    : null;
  const isFormView = view === "form";
  const covered = wipe === "cover";

  // Onda 1 (primary): entra primero al cubrir, sale última al revelar.
  // Transform en texto y no `scale`: en motion 12 el atajo corre en el hilo principal, y el barrido coincide con el envío.
  const layer1Transform = covered ? "scale(1)" : "scale(0)";
  const layer1Transition: Transition = {
    duration: covered ? DURATION.fast : DURATION.base,
    ease: EASE_OUT,
    delay: covered ? 0 : REVEAL_LAYER_GAP,
  };
  // Onda 2 (card): entra última al cubrir, sale primera al revelar.
  const layer2Transform = covered ? "scale(1)" : "scale(0)";
  const layer2Transition: Transition = {
    duration: covered ? DURATION.fast : DURATION.base,
    ease: EASE_OUT,
    delay: covered ? COVER_LAYER_GAP : 0,
  };

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div
          ref={containerRef}
          className="relative overflow-hidden rounded-2xl border border-border/40 bg-card scroll-mt-24"
        >
          {/*
            Base: el form fija el tamaño de la caja en idle y form (`invisible`
            en idle → la caja conserva el tamaño del form; idle es un overlay).
            En `done` se oculta con `hidden` para que la caja se ajuste al
            contenido compacto del éxito.
          */}
          <div className={cn(view === "idle" && "invisible", view === "done" && "hidden")} inert={!isFormView}>
            <div className="p-6">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="space-y-1">
                  <h3 className="text-label-lg">Contactar a soporte</h3>
                  <p className="text-sm text-muted-foreground">
                    {isAuthed
                      ? "Te respondemos dentro de la plataforma. Verás las respuestas en Mis tickets."
                      : "Al enviar te damos un enlace para seguir la conversación y ver nuestras respuestas. Si tienes cuenta, inicia sesión para verla en Mis tickets."}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => transitionTo("idle")}
                  aria-label="Cerrar"
                  disabled={submitting}
                >
                  <IconX className="size-4" />
                </Button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <fieldset className="space-y-2">
                  <Label className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                    ¿Sobre qué?
                  </Label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CATEGORIES.map(({ id, label, hint, Icon }) => {
                      const active = category === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setCategory(id)}
                          disabled={submitting}
                          aria-pressed={active}
                          className={cn(
                            "flex items-start gap-2 rounded-xl border p-2.5 text-left transition-colors cursor-pointer",
                            active
                              ? "border-primary/40 bg-primary/5 ring-1 ring-primary/20"
                              : "border-border/60 bg-background/40 hover:bg-background/70 hover:border-border",
                          )}
                        >
                          <Icon
                            className={cn("size-4 mt-0.5 shrink-0", active ? "text-primary" : "text-muted-foreground")}
                          />
                          <span className="min-w-0">
                            <span
                              className={cn("block text-sm font-medium leading-tight", active && "text-foreground")}
                            >
                              {label}
                            </span>
                            <span className="block text-[11px] text-muted-foreground leading-snug">{hint}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {!isAuthed && (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor={`${formId}-email`}
                      className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
                    >
                      Email
                    </Label>
                    <Input
                      ref={emailInputRef}
                      id={`${formId}-email`}
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={submitting}
                      placeholder="tucorreo@ejemplo.cl"
                      autoComplete="email"
                      maxLength={320}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label
                    htmlFor={`${formId}-subject`}
                    className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
                  >
                    Asunto
                  </Label>
                  <Input
                    ref={subjectInputRef}
                    id={`${formId}-subject`}
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    disabled={submitting}
                    placeholder="Resumen breve"
                    minLength={3}
                    maxLength={200}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor={`${formId}-body`}
                    className="text-xs uppercase tracking-wider text-muted-foreground font-medium"
                  >
                    Mensaje
                  </Label>
                  <Textarea
                    id={`${formId}-body`}
                    required
                    rows={5}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    disabled={submitting}
                    placeholder="Cuéntanos qué pasa con el detalle que tengas (links, capturas mentales, lo que sea útil)."
                    minLength={10}
                    maxLength={5000}
                  />
                  <p className="text-[11px] text-muted-foreground text-right">{body.length}/5000</p>
                </div>

                {!isAuthed && (
                  <div className="space-y-2">
                    <Label className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                      Verificación anti-spam
                    </Label>
                    <TurnstileWidget
                      onVerify={(token) => setTurnstileToken(token)}
                      onExpire={() => setTurnstileToken(null)}
                      onError={() => setTurnstileToken(null)}
                      resetSignal={turnstileResetKey}
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => transitionTo("idle")}
                    disabled={submitting}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" size="sm" disabled={submitting || (!isAuthed && !turnstileToken)}>
                    {submitting ? <IconLoader2 className="size-4 animate-spin" /> : <IconCheck className="size-4" />}
                    {submitting ? "Enviando…" : "Enviar"}
                  </Button>
                </div>
              </form>
            </div>
          </div>

          {/* IDLE: overlay con el botón centrado. */}
          {view === "idle" && (
            <div className="absolute inset-0 grid place-items-center bg-card p-6 text-center" inert={wipe !== null}>
              <div>
                <p className="text-sm text-muted-foreground mb-4">¿Tienes dudas sobre cómo manejamos tu información?</p>
                <Button
                  type="button"
                  onClick={() => transitionTo("form")}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <IconMessageCircle className="size-4" />
                  {triggerLabel}
                </Button>
              </div>
            </div>
          )}

          {/* DONE: en flujo normal — la caja se ajusta a este contenido. */}
          {view === "done" && (
            <div className="bg-success/5 p-6">
              <div className="flex items-start gap-4">
                <div className="size-12 rounded-full bg-success/10 flex items-center justify-center shrink-0 shadow-[0_0_15px_-3px_var(--color-success)] shadow-success/20">
                  <IconCircleCheck className="text-success" size={26} stroke={2} />
                </div>
                <div className="space-y-2 flex-1 min-w-0">
                  <h3 className="text-label-lg">Mensaje enviado</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Recibimos tu ticket{" "}
                    <code className="text-xs bg-background/60 px-1.5 py-0.5 rounded border border-border/60 break-all">
                      {created?.id}
                    </code>
                    .{" "}
                    {trackingPath
                      ? "Te respondemos en el enlace de seguimiento."
                      : "Te respondemos dentro de la plataforma, en Mis tickets."}
                  </p>
                  {trackingPath && (
                    <div className="space-y-2 pt-1">
                      <CopyField label="Enlace de seguimiento" value={`${window.location.origin}${trackingPath}`} />
                      <p className="text-xs text-muted-foreground">
                        Es la única forma de ver el ticket sin cuenta. Guárdalo y no lo compartas.
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-2">
                    {trackingPath && (
                      <Link
                        to={trackingPath}
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-xl bg-secondary/70 px-3 text-sm font-medium text-secondary-foreground/80 transition-colors hover:bg-primary hover:text-primary-foreground"
                      >
                        Abrir el ticket
                      </Link>
                    )}
                    {isAuthed && (
                      <Link
                        to="/ajustes/tickets"
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-xl bg-secondary/70 px-3 text-sm font-medium text-secondary-foreground/80 transition-colors hover:bg-primary hover:text-primary-foreground"
                      >
                        Ver mis tickets
                      </Link>
                    )}
                    <Button type="button" variant="secondary" size="sm" onClick={() => transitionTo("idle")}>
                      Cerrar
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* WIPE — doble onda. Onda 1 = primary; onda 2 = card, encima. */}
          <m.div
            aria-hidden
            initial={false}
            animate={{ transform: layer1Transform }}
            transition={layer1Transition}
            onAnimationComplete={onRevealLayerDone}
            className={cn(WIPE_CIRCLE_CLASS, "z-20 bg-primary")}
          />
          <m.div
            aria-hidden
            initial={false}
            animate={{ transform: layer2Transform }}
            transition={layer2Transition}
            onAnimationComplete={onCoverLayerDone}
            className={cn(WIPE_CIRCLE_CLASS, "z-30 bg-card")}
          />
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
