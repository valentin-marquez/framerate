import type { PublicProfile, PublicQuote } from "@framerate/contracts";
import { IconCalendar, IconCpu, IconLock, IconPencil, IconShare3 } from "@tabler/icons-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { CreateQuoteDialog } from "~/features/quote/components/create-quote-dialog";
import { QuoteCard } from "~/features/quote/components/quote-card";
import { AsyncImage } from "~/shared/components/primitives/async-image";
import { Button } from "~/shared/components/primitives/button";
import { useTranslation } from "~/shared/hooks/use-translation";
import { enterClass, enterStyle } from "~/shared/lib/initial-load";

/** /perfil y /u/:username (Vitrina): identidad en pirámide centrada y las cotizaciones como tarjetas con collage. */
export function ProfileView({
  profile,
  isOwner,
  quotes,
  total = quotes.length,
}: {
  profile: PublicProfile;
  isOwner: boolean;
  quotes: PublicQuote[];
  /** Cuántas tiene en total; la página sólo trae las primeras. */
  total?: number;
}) {
  const { t, lang } = useTranslation();
  const locale = lang === "en" ? "en-US" : "es-CL";
  // timeZone explícito: el servidor (Workers) y el cliente pueden estar en zonas distintas y la hidratación fallaría.
  const joined = new Date(profile.createdAt).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
    timeZone: "America/Santiago",
  });
  const name = profile.displayName || profile.username;
  // Los me gusta salen de las cotizaciones cargadas (las primeras 50): con más, la suma es un piso y lleva "+".
  const likes = quotes.reduce((sum, q) => sum + q.likeCount, 0);
  const partial = total > quotes.length;

  const share = async () => {
    const url = `${window.location.origin}/u/${profile.username}`;
    try {
      if (navigator.share) await navigator.share({ title: name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success(t("profile_share_copied"));
      }
    } catch {
      // quien cierra el diálogo de compartir no es un error
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-16 md:px-6">
      <header className="mx-auto flex max-w-xl flex-col items-center gap-4 text-center">
        <Avatar src={profile.avatarUrl} name={name} className={enterClass()} />
        <div className={`min-w-0 max-w-full ${enterClass()}`} style={enterStyle(50)}>
          <h1 className="text-balance text-foreground text-title-h4 wrap-anywhere">{name}</h1>
          <p className="truncate text-muted-foreground text-paragraph-md">@{profile.username}</p>
        </div>
        {profile.bio && (
          <p
            className={`max-w-full whitespace-pre-line text-foreground/85 text-paragraph-md wrap-anywhere ${enterClass()}`}
            style={enterStyle(100)}
          >
            {profile.bio}
          </p>
        )}
        <dl
          className={`flex flex-wrap justify-center gap-x-6 gap-y-2 text-paragraph-sm ${enterClass()}`}
          style={enterStyle(150)}
        >
          <Stat
            value={total}
            label={t(total === 1 ? "profile_stat_quotes_one" : "profile_stat_quotes_other")}
            locale={locale}
          />
          <Stat value={likes} plus={partial} label={t("profile_stat_likes")} locale={locale} />
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <IconCalendar className="size-4" stroke={1.75} />
            {t("profile_joined", { date: joined })}
          </div>
        </dl>
        <div className={`flex flex-wrap justify-center gap-2 ${enterClass()}`} style={enterStyle(200)}>
          <Button variant="secondary" onClick={share}>
            <IconShare3 className="size-4" />
            {t("profile_share")}
          </Button>
          {isOwner && (
            <Button variant="secondary" nativeButton={false} render={<Link to="/ajustes/cuenta" />}>
              <IconPencil className="size-4" />
              {t("profile_edit")}
            </Button>
          )}
        </div>
      </header>

      <section className="mt-12 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-foreground text-label-lg">
            {t(isOwner ? "profile_quotes_title_owner" : "profile_quotes_title_other", { name })}
          </h2>
          {isOwner && quotes.length > 0 && <CreateQuoteDialog />}
        </div>
        {quotes.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-3xl border border-border border-dashed px-6 py-16 text-center">
            <IconCpu className="size-6 text-muted-foreground" stroke={1.5} />
            <p className="text-foreground text-label-md">
              {t(isOwner ? "profile_no_quotes_owner" : "profile_no_quotes_other")}
            </p>
            {isOwner && (
              <>
                <p className="mb-2 max-w-sm text-muted-foreground text-paragraph-sm">
                  {t("profile_no_quotes_owner_cta")}
                </p>
                <CreateQuoteDialog />
              </>
            )}
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {quotes.map((quote, i) => (
              // La primera fila sigue la cascada de la cabecera; las de más abajo no se ven al cargar.
              <li
                key={quote.id}
                className={`relative ${i < 4 ? enterClass() : ""}`}
                style={i < 4 ? enterStyle(250 + i * 50) : undefined}
              >
                <QuoteCard quote={quote} showAuthor={false} />
                {/* Sólo el dueño ve las que no son públicas: un rótulo sobre el collage las distingue. */}
                {quote.visibility !== "public" && (
                  <span className="absolute top-2.5 right-2.5 z-[2] inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-card/90 px-1.5 py-0.5 text-label-2xs text-muted-foreground">
                    {quote.visibility === "private" && <IconLock className="size-3" stroke={1.75} />}
                    {t(`quote_visibility_${quote.visibility}`)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ value, plus, label, locale }: { value: number; plus?: boolean; label: string; locale: string }) {
  return (
    <div className="flex items-baseline gap-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="order-first text-foreground text-label-md tabular-nums">
        {value.toLocaleString(locale)}
        {plus && "+"}
      </dd>
    </div>
  );
}

/** Foto del proveedor de inicio de sesión o la inicial sobre la superficie del sistema (sin colores inventados). */
function Avatar({ src, name, className }: { src: string | null; name: string; className?: string }) {
  const initial = (
    <span className="flex size-full items-center justify-center text-muted-foreground text-title-h4">
      {(name.match(/\p{L}/u)?.[0] ?? "?").toUpperCase()}
    </span>
  );
  return (
    <div className={`relative size-24 shrink-0 overflow-hidden rounded-full bg-secondary ${className ?? ""}`}>
      {src ? (
        <AsyncImage src={src} alt={name} className="absolute inset-0 size-full object-cover" errorFallback={initial} />
      ) : (
        initial
      )}
    </div>
  );
}
