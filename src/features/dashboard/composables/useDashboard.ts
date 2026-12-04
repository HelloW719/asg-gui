import { computed, ref, watch } from "vue";
import { useAppStatus } from "@/app/useAppStatus";
import { useAsgServices } from "@/app/useAsgServices";
import { useSessionStore } from "@/stores/session";
import type { EngineInfo, ExtensionInfo, ServiceProbe } from "@/types/cli";

export interface DashboardServiceCard {
  name: string;
  displayName: string;
  probe: ServiceProbe;
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

export function useDashboard() {
  const appStatus = useAppStatus();
  const services = useAsgServices();
  const session = useSessionStore();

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

  const engines = ref<EngineInfo[]>([]);
  const plugins = ref<ExtensionInfo[]>([]);
  const enginesLoading = ref(false);
  const pluginsLoading = ref(false);
  const enginesError = ref<string | null>(null);
  const pluginsError = ref<string | null>(null);
  let inventoryRevision = 0;

  const activeEngines = computed(() =>
    engines.value.filter((engine) => engine.enabled),
  );
  const activePlugins = computed(() =>
    plugins.value.filter((plugin) => !plugin.error),
  );

  async function loadEngines(revision: number): Promise<void> {
    enginesLoading.value = true;
    enginesError.value = null;
    try {
      const next = await services.sources.listEngines();
      if (revision === inventoryRevision) engines.value = next;
    } catch (cause) {
      if (revision === inventoryRevision) enginesError.value = errorMessage(cause);
    } finally {
      if (revision === inventoryRevision) enginesLoading.value = false;
    }
  }

  async function loadPlugins(revision: number): Promise<void> {
    pluginsLoading.value = true;
    pluginsError.value = null;
    try {
      const next = await services.sources.listExtensions();
      if (revision === inventoryRevision) plugins.value = next;
    } catch (cause) {
      if (revision === inventoryRevision) pluginsError.value = errorMessage(cause);
    } finally {
      if (revision === inventoryRevision) pluginsLoading.value = false;
    }
  }

  function loadInventory(): void {
    if (!session.rootValid) return;
    const revision = ++inventoryRevision;
    void Promise.all([loadEngines(revision), loadPlugins(revision)]);
  }

  watch(
    () => [session.root, session.rootValid] as const,
    () => {
      if (!session.rootValid) {
        inventoryRevision += 1;
        engines.value = [];
        plugins.value = [];
        enginesLoading.value = false;
        pluginsLoading.value = false;
        enginesError.value = null;
        pluginsError.value = null;
        return;
      }
      loadInventory();
    },
    { immediate: true },
  );

  return {
    serviceCards,
    activeEngines,
    activePlugins,
    enginesLoading,
    pluginsLoading,
    enginesError,
    pluginsError,
  };
}
