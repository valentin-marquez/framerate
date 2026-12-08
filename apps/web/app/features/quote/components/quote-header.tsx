import type { QuoteDetail } from "@framerate/contracts";
import type { ReactNode } from "react";
import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "~/shared/hooks/use-translation";
import { cn } from "~/shared/lib/utils";

interface QuoteHeaderProps {
  quote: Pick<QuoteDetail, "name" | "description" | "author" | "updatedAt">;
  /** Va junto al autor y la fecha (el me gusta). */
  children?: ReactNode;
  /** Va a la derecha en escritorio (lo del dueño: visibilidad y su menú). */
  actions?: ReactNode;
}

/** Título, autor, fecha y descripción; las acciones a la derecha. En teléfono, una columna centrada (la pirámide). */
export function QuoteHeader({ quote, children, actions }: QuoteHeaderProps) {
  const { t } = useTranslation();
  const { author } = quote;
  const [open, setOpen] = useState(false);
  // ponytail: largo por caracteres y no medido, para no leer el layout; ~3 líneas al ancho de max-w-3xl.
  const long = (quote.description?.length ?? 0) > 280;

  return (
    <header className="flex flex-col gap-4 max-lg:items-center max-lg:text-center lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1 space-y-1.5">
        <h1 className="text-foreground text-title-h4">{quote.name}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label-xs text-muted-foreground max-lg:justify-center">
          <Link to={`/u/${author.username}`} className="flex items-center gap-1.5 hover:text-foreground">
            {author.avatarUrl && (
              <img src={author.avatarUrl} alt="" className="size-5 rounded-full" referrerPolicy="no-referrer" />
            )}
            @{author.username}
          </Link>
          <span>
            {t("updated_on", {
              // react-doctor-disable-next-line rendering-hydration-mismatch-time -- timezone-stabilized output (es-CL, America/Santiago)
              date: new Date(quote.updatedAt).toLocaleDateString("es-CL", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "America/Santiago",
              }),
            })}
          </span>
          {children}
        </div>
        {quote.description && (
          <div className="max-w-3xl max-lg:mx-auto">
            <p className={cn("text-muted-foreground text-paragraph-sm", !open && long && "line-clamp-3")}>
              {quote.description}
            </p>
            {long && (
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="cursor-pointer text-foreground text-label-xs underline-offset-2 hover:underline"
              >
                {open ? "Ver menos" : "Ver más"}
              </button>
            )}
          </div>
        )}
      </div>
      {actions}
    </header>
  );
}
