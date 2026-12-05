import { useEffect, useState } from "react";
import { ProviderIcon } from "~/features/auth/components/provider-icons";
import { useAuthProviders } from "~/features/auth/hooks/useAuth";
import { Button } from "~/shared/components/primitives/button";
import { useTranslation } from "~/shared/hooks/use-translation";
import { cn } from "~/shared/lib/utils";

interface AuthProvidersListProps {
  /** Path to return to after login. Defaults to current location at mount time. */
  returnTo?: string;
  className?: string;
}

/** Un botón por proveedor habilitado; el primero es la acción principal. */
export function AuthProvidersList({ returnTo, className }: AuthProvidersListProps) {
  const { t } = useTranslation();
  const providers = useAuthProviders();
  // returnTo cae en window.location en cliente. SSR-safe: si no hay window, "/".
  const [path, setPath] = useState<string>(returnTo || "/");

  useEffect(() => {
    if (returnTo) return;
    if (typeof window !== "undefined") {
      setPath(window.location.pathname + window.location.search);
    }
  }, [returnTo]);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {providers.map(({ id, label }, i) => (
        <form key={id} method="post" action="/action/auth" className="w-full">
          <input type="hidden" name="action" value="login" />
          <input type="hidden" name="provider" value={id} />
          <input type="hidden" name="returnTo" value={path} />
          <Button type="submit" size="lg" variant={i === 0 ? "default" : "secondary"} className="w-full gap-2">
            <ProviderIcon id={id} />
            <span>{t("continue_with", { provider: label })}</span>
          </Button>
        </form>
      ))}
    </div>
  );
}
