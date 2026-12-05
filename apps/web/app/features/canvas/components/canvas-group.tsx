/** Marca el espacio vacío del lienzo: un arrastre que empieza aquí mueve la cámara. Los componentes nunca la llevan. */
export const PAN_ATTR = { "data-canvas-pan": "" };

export function CanvasGroup({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section
      id={`lienzo-${id}`}
      aria-labelledby={`lienzo-${id}-title`}
      className="mb-24 break-inside-avoid"
      {...PAN_ATTR}
    >
      <h2 id={`lienzo-${id}-title`} className="mb-2 text-muted-foreground text-sm" {...PAN_ATTR}>
        {title}
      </h2>
      <div
        className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-x-12 gap-y-10 rounded-2xl border border-muted-foreground/25 border-dashed p-8"
        {...PAN_ATTR}
      >
        {children}
      </div>
    </section>
  );
}

/** Un ejemplo: su rótulo (el valor de la prop que cambia) y el componente tal cual. */
export function Slot({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2 flex flex-col gap-3" : "flex flex-col gap-3"} {...PAN_ATTR}>
      <code className="font-mono text-muted-foreground text-xs" {...PAN_ATTR}>
        {label}
      </code>
      <div className="flex min-h-10 flex-wrap items-center gap-3" {...PAN_ATTR}>
        {children}
      </div>
    </div>
  );
}
