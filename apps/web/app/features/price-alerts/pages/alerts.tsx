import type { FilterAlert, PriceAlert } from "@framerate/contracts";
import { toast } from "sonner";
import { getAuthUser } from "~/features/auth/services/auth.server";
import { FilterAlertList, PriceAlertList } from "~/features/price-alerts/components/price-alert-list";
import {
  useFilterAlerts,
  usePriceAlerts,
  useRemoveFilterAlert,
  useRemovePriceAlert,
  useSaveFilterAlert,
  useSavePriceAlert,
} from "~/features/price-alerts/hooks/usePriceAlerts";
import { filterAlertsService, priceAlertsService } from "~/features/price-alerts/services/price-alerts";
import { useTranslation } from "~/shared/hooks/use-translation";
import type { Route } from "./+types/alerts";

export function meta() {
  return [{ title: "Alertas de precio - Framerate" }, { name: "robots", content: "noindex, nofollow" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await getAuthUser(request);
  if (!user) throw new Response("Unauthorized", { status: 401 });
  const [products, searches] = await Promise.all([priceAlertsService.list(), filterAlertsService.list()]);
  return { products, searches };
}

export default function AlertsSettings({ loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const products = usePriceAlerts({ initialData: loaderData.products });
  const searches = useFilterAlerts({ initialData: loaderData.searches });
  const removeProduct = useRemovePriceAlert();
  const saveProduct = useSavePriceAlert();
  const removeSearch = useRemoveFilterAlert();
  const saveSearch = useSaveFilterAlert();

  // Una cumplida no se deshace: volver a crearla la dejaría activa.
  const removed = (notifiedAt: string | null, undo: (onError: () => void) => void) => ({
    onSuccess: () =>
      toast("Alerta quitada", {
        action: notifiedAt
          ? undefined
          : {
              label: t("undo"),
              onClick: () => undo(() => toast.error("No pudimos volver a crear la alerta.")),
            },
      }),
    onError: () => toast.error("No pudimos quitar la alerta. Inténtalo de nuevo."),
  });

  const onRemoveProduct = ({ product, targetPrice, notifiedAt }: PriceAlert) =>
    removeProduct.mutate(
      product.id,
      removed(notifiedAt, (onError) => saveProduct.mutate({ productId: product.id, targetPrice }, { onError })),
    );

  const onRemoveSearch = ({ id, category, filters, targetPrice, notifiedAt }: FilterAlert) =>
    removeSearch.mutate(
      id,
      removed(notifiedAt, (onError) => saveSearch.mutate({ category, filters, targetPrice }, { onError })),
    );

  return (
    <div className="space-y-8">
      <PriceAlertList
        alerts={products.data?.alerts ?? []}
        onRemove={onRemoveProduct}
        removingId={removeProduct.isPending ? removeProduct.variables : null}
      />
      <FilterAlertList
        alerts={searches.data?.alerts ?? []}
        onRemove={onRemoveSearch}
        removingId={removeSearch.isPending ? removeSearch.variables : null}
      />
    </div>
  );
}
