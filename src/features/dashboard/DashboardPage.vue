<script setup lang="ts">
import ConfirmDialog from "@/shared/ui/ConfirmDialog.vue";
import InlineNotice from "@/shared/ui/InlineNotice.vue";
import ServiceProbes from "./components/ServiceProbes.vue";
import StatusOverview from "./components/StatusOverview.vue";
import { useDashboard } from "./composables/useDashboard";

const dashboard = useDashboard();
</script>

<template>
  <div class="page dashboard-page">
    <InlineNotice
      v-if="dashboard.actionError.value || dashboard.jobs.lastError"
      tone="error"
      :message="dashboard.actionError.value ?? dashboard.jobs.lastError ?? ''"
      dismissible
      @dismiss="dashboard.dismissError"
    />

    <StatusOverview
      :busy="dashboard.jobs.hasRunningOperation"
      @start="dashboard.runLifecycle('start')"
      @restart="dashboard.requestLifecycle('restart')"
      @stop="dashboard.requestLifecycle('stop')"
    />

    <ServiceProbes :services="dashboard.serviceCards.value" />

    <ConfirmDialog
      :open="dashboard.pendingAction.value === 'restart'"
      title="重启整栈？"
      description="gateway、SearXNG 与 FlareSolverr 会依次停止并重新启动，所有 MCP 连接都会短暂断开。"
      confirm-label="确认重启"
      @update:open="(open) => !open && (dashboard.pendingAction.value = null)"
      @confirm="dashboard.confirmPending"
    />
    <ConfirmDialog
      :open="dashboard.pendingAction.value === 'stop'"
      title="停止整栈？"
      description="当前所有搜索与抓取请求将中断，MCP 连接会关闭。GUI 本身会继续运行。"
      confirm-label="停止服务"
      destructive
      @update:open="(open) => !open && (dashboard.pendingAction.value = null)"
      @confirm="dashboard.confirmPending"
    />
  </div>
</template>

<style src="./styles/dashboard.css"></style>
