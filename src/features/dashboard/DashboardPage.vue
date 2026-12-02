<script setup lang="ts">
import ServiceProbes from "./components/ServiceProbes.vue";
import { useDashboard } from "./composables/useDashboard";

const dashboard = useDashboard();
</script>

<template>
  <div class="page dashboard-page">
    <ServiceProbes :services="dashboard.serviceCards.value" />
  </div>
</template>

<style src="./styles/dashboard.css"></style>
