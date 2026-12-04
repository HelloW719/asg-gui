<script setup lang="ts">
import ActiveInventory from "./components/ActiveInventory.vue";
import ServiceProbes from "./components/ServiceProbes.vue";
import { useDashboard } from "./composables/useDashboard";

const dashboard = useDashboard();
</script>

<template>
  <div class="page dashboard-page">
    <ServiceProbes :services="dashboard.serviceCards.value" />
    <ActiveInventory
      :engines="dashboard.activeEngines.value"
      :plugins="dashboard.activePlugins.value"
      :engines-loading="dashboard.enginesLoading.value"
      :plugins-loading="dashboard.pluginsLoading.value"
      :engines-error="dashboard.enginesError.value"
      :plugins-error="dashboard.pluginsError.value"
    />
  </div>
</template>

<style src="./styles/dashboard.css"></style>
