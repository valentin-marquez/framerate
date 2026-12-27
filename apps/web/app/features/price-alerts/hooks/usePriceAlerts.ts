import type { PriceAlertList } from "@framerate/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { priceAlertsService } from "~/features/price-alerts/services/price-alerts";
import { priceAlertKeys } from "~/shared/lib/query-keys";

export function usePriceAlerts(options?: { enabled?: boolean; initialData?: PriceAlertList }) {
  return useQuery({ queryKey: priceAlertKeys.all, queryFn: priceAlertsService.list, ...options });
}

// Las dos mutaciones esperan la lista nueva antes de terminar: quien las llama ya ve la alerta al resolver.
export function useSavePriceAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, targetPrice }: { productId: number; targetPrice: number }) =>
      priceAlertsService.save(productId, targetPrice),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: priceAlertKeys.all }),
  });
}

export function useRemovePriceAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (productId: number) => priceAlertsService.remove(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: priceAlertKeys.all }),
  });
}
