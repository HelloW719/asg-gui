<script setup lang="ts">
import { CircleStop, Play, RotateCcw } from "@lucide/vue";
import BaseButton from "@/shared/ui/BaseButton.vue";

defineProps<{
  busy: boolean;
}>();

const emit = defineEmits<{
  start: [];
  restart: [];
  stop: [];
}>();
</script>

<template>
  <div class="status-deck">
    <section class="status-hero glass-surface">
      <div class="status-hero__copy">
        <div class="action-row">
          <BaseButton variant="primary" :disabled="busy" @click="emit('start')">
            <template #icon><Play :size="16" /></template>
            启动
          </BaseButton>
          <BaseButton variant="secondary" :disabled="busy" @click="emit('restart')">
            <template #icon><RotateCcw :size="16" /></template>
            重启
          </BaseButton>
          <BaseButton variant="ghost" danger-text :disabled="busy" @click="emit('stop')">
            <template #icon><CircleStop :size="16" /></template>
            停止
          </BaseButton>
        </div>
      </div>
    </section>
  </div>
</template>
