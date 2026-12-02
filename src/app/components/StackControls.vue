<script setup lang="ts">
import { computed, ref } from "vue";
import { Play, RotateCcw } from "@lucide/vue";
import { useAppStatus } from "@/app/useAppStatus";
import { useAsgServices } from "@/app/useAsgServices";
import BaseButton from "@/shared/ui/BaseButton.vue";
import ConfirmDialog from "@/shared/ui/ConfirmDialog.vue";
import { useJobsStore } from "@/stores/jobs";

type LifecycleAction = "start" | "restart";

const appStatus = useAppStatus();
const jobs = useJobsStore();
const serviceClient = useAsgServices();
const restartPending = ref(false);
const actionError = ref<string | null>(null);
const lifecycleLock = ref<LifecycleAction | null>(null);

const stackRunning = computed(() => appStatus.serviceOnlineCount.value > 0);
const busy = computed(
  () => jobs.hasRunningOperation || lifecycleLock.value !== null,
);

function handleAction(): void {
  if (busy.value) return;
  if (stackRunning.value) requestRestart();
  else void runLifecycle("start");
}

async function runLifecycle(action: LifecycleAction): Promise<void> {
  if (lifecycleLock.value) return;
  lifecycleLock.value = action;
  actionError.value = null;
  try {
    await serviceClient.lifecycle.run(action);
    await appStatus.refresh();
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : String(error);
  } finally {
    lifecycleLock.value = null;
  }
}

function requestRestart(): void {
  restartPending.value = true;
}

function confirmRestart(): void {
  restartPending.value = false;
  void runLifecycle("restart");
}
</script>

<template>
  <div class="stack-controls">
    <p
      v-if="actionError"
      class="stack-controls__error"
      role="alert"
      title="点击清除"
      @click="actionError = null"
    >
      {{ actionError }}
    </p>
    <div class="stack-controls__buttons">
      <div class="stack-controls__action" @click="handleAction">
        <BaseButton
          v-if="!stackRunning"
          variant="primary"
          :disabled="busy"
          :loading="lifecycleLock === 'start'"
          aria-label="启动整栈"
          title="启动整栈"
        >
          <template #icon><Play :size="16" /></template>
        </BaseButton>
        <BaseButton
          v-else
          variant="secondary"
          :disabled="busy"
          :loading="lifecycleLock === 'restart'"
          aria-label="重启整栈"
          title="重启整栈"
        >
          <template #icon><RotateCcw :size="16" /></template>
        </BaseButton>
        <span class="stack-controls__label" aria-hidden="true">
          {{ stackRunning ? "重启" : "启动" }}
        </span>
      </div>
    </div>

    <ConfirmDialog
      :open="restartPending"
      title="重启整栈？"
      description="gateway、SearXNG 与 FlareSolverr 会依次停止并重新启动，所有 MCP 连接都会短暂断开。"
      confirm-label="确认重启"
      @update:open="(open) => !open && (restartPending = false)"
      @confirm="confirmRestart"
    />
  </div>
</template>
