import type { FilterAlertList, PriceAlertList } from "@framerate/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { filterAlertsService, priceAlertsService } from "~/features/price-alerts/services/price-alerts";
import { filterAlertKeys, priceAlertKeys } from "~/shared/lib/query-keys";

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

export function useFilterAlerts(options?: { enabled?: boolean; initialData?: FilterAlertList }) {
  return useQuery({ queryKey: filterAlertKeys.all, queryFn: filterAlertsService.list, ...options });
}

export function useSaveFilterAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: filterAlertsService.save,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: filterAlertKeys.all }),
  });
}

export function useRemoveFilterAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: filterAlertsService.remove,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: filterAlertKeys.all }),
  });
}
