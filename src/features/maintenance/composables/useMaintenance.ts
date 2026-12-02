import { onMounted, ref } from "vue";
import { useAsgServices } from "@/app/useAsgServices";
import { useJobsStore } from "@/stores/jobs";
import type {
  AdFilterLevel,
  BrowserStatus,
  UpdateCheckStatus,
} from "@/types/cli";
import {
  adlistSuccessMessage,
  updateSuccessMessage,
} from "../maintenancePresentation";

export function useMaintenance() {
  const jobs = useJobsStore();
  const serviceClient = useAsgServices();
  const browser = ref<BrowserStatus | null>(null);
  const update = ref<UpdateCheckStatus | null>(null);
  const adLevel = ref<AdFilterLevel>("ads");
  const error = ref<string | null>(null);
  const success = ref<string | null>(null);
  const updateConfirm = ref(false);

  function setError(cause: unknown): void {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }

  async function loadBrowser(): Promise<void> {
    try {
      browser.value = await serviceClient.maintenance.browserStatus();
    } catch {
      // 浏览器状态读取失败不影响其他维护操作。
    }
  }

  async function installBrowser(full: boolean): Promise<void> {
    error.value = null;
    success.value = null;
    try {
      browser.value = await serviceClient.maintenance.installBrowser(full);
      success.value = "Playwright 浏览器安装完成。";
    } catch (cause) {
      setError(cause);
    }
  }

  async function updateAdlist(): Promise<void> {
    error.value = null;
    success.value = null;
    try {
      const result =
        await serviceClient.maintenance.updateAdlist(adLevel.value);
      success.value = adlistSuccessMessage(result);
    } catch (cause) {
      setError(cause);
    }
  }

  async function checkUpdate(): Promise<void> {
    error.value = null;
    success.value = null;
    try {
      update.value = await serviceClient.maintenance.checkUpdate();
    } catch (cause) {
      setError(cause);
    }
  }

  async function applyUpdate(): Promise<void> {
    updateConfirm.value = false;
    error.value = null;
    success.value = null;
    try {
      const result = await serviceClient.maintenance.applyUpdate();
      await checkUpdate();
      if (!error.value) {
        success.value = updateSuccessMessage(result);
      }
    } catch (cause) {
      setError(cause);
    }
  }

  onMounted(() => {
    void loadBrowser();
  });

  return {
    jobs,
    browser,
    update,
    adLevel,
    error,
    success,
    updateConfirm,
    installBrowser,
    updateAdlist,
    checkUpdate,
    applyUpdate,
  };
}
