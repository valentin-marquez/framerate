import { IconLogout, IconPlus, IconSettings, IconUserCircle } from "@tabler/icons-react";
import { lazy, Suspense, useState } from "react";
import { Link } from "react-router";
import { useProfile, useUser } from "~/features/auth/hooks/useAuth";
import { MyStoresMenu } from "~/features/stores/components/my-stores-menu";
import { AdminMenu } from "~/shared/components/layout/admin-menu";
import { useTranslation } from "~/shared/hooks/use-translation";
import { cn } from "~/shared/lib/utils";
import { AsyncImage } from "../primitives/async-image";
import { buttonVariants } from "../primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../primitives/dropdown-menu";

// Los diálogos se descargan al abrirse por primera vez: el navbar está en todas las páginas y no deben pesar en la carga.
const LoginDialog = lazy(() =>
  import("~/features/auth/components/login-dialog").then((m) => ({ default: m.LoginDialog })),
);
const CreateQuoteDialog = lazy(() =>
  import("~/features/quote/components/create-quote-dialog").then((m) => ({ default: m.CreateQuoteDialog })),
);

/** Avatar con el menú de cuenta, o el botón de ingreso sin sesión. */
export function UserMenu() {
  const user = useUser();
  const profile = useProfile();
  const { t } = useTranslation();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  // Una vez montado, el diálogo queda montado: así cierra con su animación.
  const [quoteMounted, setQuoteMounted] = useState(false);
  const [loginMounted, setLoginMounted] = useState(false);
  const profileHref = profile?.username ? `/u/${profile.username}` : "/perfil";

  return user ? (
    // `key` distinta por rama: ambas ramas del ternario renderizan
    // <DropdownMenu> en la misma posición JSX. Sin keys, React reusa
    // la misma instancia de MenuRoot al cambiar `user` y el prop
    // `open` salta controlled↔uncontrolled (warning de Base UI).
    <>
      <DropdownMenu key="user-menu" open={userMenuOpen} onOpenChange={setUserMenuOpen}>
        <DropdownMenuTrigger
          aria-label={t("user")}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "rounded-full p-0",
            // Suaviza el foco: el ring de 3px + border-ring de buttonVariants
            // se ve muy fuerte (blanco puro en dark) alrededor del avatar.
            "focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:border-transparent",
          )}
        >
          {profile?.avatar_url ? (
            <AsyncImage
              src={profile?.avatar_url}
              alt={profile?.full_name || user.email || "avatar"}
              className="size-6 shrink-0 rounded-full object-cover"
            />
          ) : (
            <IconUserCircle className="size-6 shrink-0 text-muted-foreground" stroke={1.5} />
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" side="bottom" className="w-69 text-base rounded-xl">
          <DropdownMenuItem
            className="flex items-center gap-3 p-3"
            render={<Link to={profileHref} prefetch="intent" />}
          >
            {profile?.avatar_url ? (
              <AsyncImage
                src={profile?.avatar_url}
                alt={profile?.full_name || user.email || "avatar"}
                className="size-12 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="size-12 rounded-full bg-muted flex items-center justify-center shrink-0">
                <IconUserCircle className="size-7 text-muted-foreground" />
              </div>
            )}
            <div className="flex flex-col min-w-0 flex-1">
              <p className="text-base font-medium text-foreground truncate">
                {profile?.full_name || profile?.username || t("user")}
              </p>
              {user.email && <p className="text-sm text-muted-foreground truncate">{user.email}</p>}
            </div>
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem
              onClick={() => {
                setQuoteMounted(true);
                setQuoteOpen(true);
              }}
            >
              <IconPlus className="size-5" />
              <span>{t("create_quote")}</span>
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link to={profileHref} prefetch="intent" />}>
              <IconUserCircle className="size-5" />
              <span>{t("profile")}</span>
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link to="/ajustes" prefetch="intent" />}>
              <IconSettings className="size-5" />
              <span>{t("settings")}</span>
            </DropdownMenuItem>

            {/* Sólo se monta cuando el dropdown está abierto: evita un */}
            {/* fetch innecesario al cargar la navbar para users sin tiendas. */}
            {userMenuOpen && <MyStoresMenu enabled={userMenuOpen} />}
            {userMenuOpen && <AdminMenu enabled={userMenuOpen} />}

            <DropdownMenuSeparator />
            <form method="post" action="/action/auth">
              <input type="hidden" name="action" value="logout" />
              <DropdownMenuItem nativeButton className="w-full cursor-pointer" render={<button type="submit" />}>
                <IconLogout className="size-5" />
                <span>{t("logout")}</span>
              </DropdownMenuItem>
            </form>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {quoteMounted && (
        <Suspense fallback={null}>
          <CreateQuoteDialog open={quoteOpen} onOpenChange={setQuoteOpen} />
        </Suspense>
      )}
    </>
  ) : (
    <>
      <button
        type="button"
        onClick={() => {
          setLoginMounted(true);
          setLoginOpen(true);
        }}
        className="inline-flex h-8 cursor-pointer items-center justify-center rounded-full bg-secondary px-3.5 font-medium text-foreground text-sm transition-colors hover:bg-primary hover:text-primary-foreground"
      >
        {t("login")}
      </button>
      {loginMounted && (
        <Suspense fallback={null}>
          <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} />
        </Suspense>
      )}
    </>
  );
}
