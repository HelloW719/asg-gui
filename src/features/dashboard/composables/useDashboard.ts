import { computed } from "vue";
import { useAppStatus } from "@/app/useAppStatus";
import type { ServiceProbe } from "@/types/cli";

export interface DashboardServiceCard {
  name: string;
  displayName: string;
  probe: ServiceProbe;
}

export function useDashboard() {
  const appStatus = useAppStatus();

  const serviceCards = computed<DashboardServiceCard[]>(() => {
    const data = appStatus.status.value?.services;
    return [
      { name: "gateway", displayName: "Gateway", probe: data?.gateway },
      { name: "searxng", displayName: "SearXNG", probe: data?.searxng },
      {
        name: "flaresolverr",
        displayName: "FlareSolverr",
        probe: data?.flaresolverr,
      },
    ].filter((item): item is DashboardServiceCard => Boolean(item.probe));
  });

  return { serviceCards };
}
