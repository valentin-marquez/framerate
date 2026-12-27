import type { PriceAlert } from "@framerate/contracts";
import { toast } from "sonner";
import { getAuthUser } from "~/features/auth/services/auth.server";
import { PriceAlertList } from "~/features/price-alerts/components/price-alert-list";
import { usePriceAlerts, useRemovePriceAlert, useSavePriceAlert } from "~/features/price-alerts/hooks/usePriceAlerts";
import { priceAlertsService } from "~/features/price-alerts/services/price-alerts";
import { useTranslation } from "~/shared/hooks/use-translation";
import type { Route } from "./+types/alerts";

export function meta() {
  return [{ title: "Alertas de precio - Framerate" }, { name: "robots", content: "noindex, nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await getAuthUser(request);
  if (!user) throw new Response("Unauthorized", { status: 401 });
  return priceAlertsService.list();
}

export default function AlertsSettings({ loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { data } = usePriceAlerts({ initialData: loaderData });
  const remove = useRemovePriceAlert();
  const save = useSavePriceAlert();

  const onRemove = ({ product, targetPrice, notifiedAt }: PriceAlert) =>
    remove.mutate(product.id, {
      onSuccess: () =>
        toast("Alerta quitada", {
          // Una cumplida no se deshace: volver a crearla la dejaría activa.
          action: notifiedAt
            ? undefined
            : {
                label: t("undo"),
                onClick: () =>
                  save.mutate(
                    { productId: product.id, targetPrice },
                    { onError: () => toast.error("No pudimos volver a crear la alerta.") },
                  ),
              },
        }),
      onError: () => toast.error("No pudimos quitar la alerta. Inténtalo de nuevo."),
    });

  return (
    <PriceAlertList
      alerts={data?.alerts ?? []}
      onRemove={onRemove}
      removingId={remove.isPending ? remove.variables : null}
    />
  );
}
