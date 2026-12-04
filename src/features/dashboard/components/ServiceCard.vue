<script setup lang="ts">
import { computed } from "vue";
import { CircleAlert } from "@lucide/vue";
import type { ServiceProbe } from "@/types/cli";

const props = defineProps<{
  name: string;
  displayName: string;
  probe: ServiceProbe;
}>();

const statusText = computed(() => (props.probe.up ? "CONNECT" : "DISCONNECT"));
</script>

<template>
  <article
    class="service-card"
    :class="[
      `service-card--${name}`,
      { 'service-card--down': !probe.up },
    ]"
    :aria-label="`${displayName}，${statusText}`"
  >
    <header class="service-card__heading">
      <h3 class="service-card__title">{{ displayName }}</h3>
    </header>

    <div class="service-card__latency">
      <span>响应延迟</span>
      <div>
        <strong>{{ probe.latency_ms ?? "—" }}</strong>
        <small v-if="probe.latency_ms !== undefined">ms</small>
      </div>
    </div>

    <span
      class="service-card__state"
      :class="{ 'service-card__state--down': !probe.up }"
      role="status"
    >{{ statusText }}</span>

    <p v-if="probe.error" class="service-card__error" :title="probe.error">
      <CircleAlert :size="15" :stroke-width="1.8" aria-hidden="true" />
      {{ probe.error }}
    </p>
  </article>
</template>

