import type { Health } from "@framerate/contracts";
import { type AdminCounts, countsFrom } from "~/shared/components/layout/admin-page";
import { api } from "~/shared/lib/api";

/** Para las pestañas de /admin. Si el estado falla, van sin número. */
export function adminCounts(): Promise<AdminCounts | null> {
  return api
    .get<Health>("/v1/admin/health")
    .then(countsFrom)
    .catch(() => null);
}
