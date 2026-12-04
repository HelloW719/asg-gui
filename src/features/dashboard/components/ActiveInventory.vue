<script setup lang="ts">
import type { EngineGroup, EngineInfo, ExtensionInfo } from "@/types/cli";

defineProps<{
  engines: EngineInfo[];
  plugins: ExtensionInfo[];
  enginesLoading: boolean;
  pluginsLoading: boolean;
  enginesError: string | null;
  pluginsError: string | null;
}>();

const groupLabels: Record<EngineGroup, string> = {
  searxng: "SearXNG",
  "gateway.search": "Gateway 搜索",
  "gateway.reverse_image": "以图搜图",
  "gateway.upstream": "上游模型",
};

function extensionMeta(plugin: ExtensionInfo): string {
  const parts: string[] = [];
  if (plugin.version) parts.push(`v${plugin.version}`);
  if (plugin.provides?.length) parts.push(plugin.provides.join(" / "));
  return parts.join(" · ");
}
</script>

<template>
  <section class="section-block">
    <m3e-card class="inventory-board" variant="filled">
      <div slot="content" class="inventory-grid">
        <section class="inventory-panel" aria-labelledby="active-engines-title">
          <header class="inventory-heading">
            <h2 id="active-engines-title" class="inventory-title">ENGINES</h2>
          </header>

          <div class="inventory-body">
            <p v-if="enginesLoading" class="inventory-note">正在读取引擎…</p>
            <p
              v-else-if="enginesError"
              class="inventory-note inventory-note--error"
              :title="enginesError"
            >
              引擎读取失败
            </p>
            <p v-else-if="engines.length === 0" class="inventory-note">
              当前没有启用的引擎
            </p>
            <ul v-else class="inventory-list">
              <li
                v-for="engine in engines"
                :key="engine.id"
                class="inventory-item"
              >
                <span class="inventory-item__name">{{ engine.name }}</span>
                <span class="inventory-item__meta">
                  {{ groupLabels[engine.group] }}
                </span>
              </li>
            </ul>

            <span
              class="inventory-count"
              :aria-label="`${engines.length} 个生效引擎`"
            >
              {{ enginesLoading || enginesError ? "—" : engines.length }}
            </span>
          </div>
        </section>

        <section class="inventory-panel" aria-labelledby="active-plugins-title">
          <header class="inventory-heading">
            <h2 id="active-plugins-title" class="inventory-title">PLUGINS</h2>
          </header>

          <div class="inventory-body">
            <p v-if="pluginsLoading" class="inventory-note">正在读取插件…</p>
            <p
              v-else-if="pluginsError"
              class="inventory-note inventory-note--error"
              :title="pluginsError"
            >
              插件读取失败
            </p>
            <p v-else-if="plugins.length === 0" class="inventory-note">
              当前没有安装插件
            </p>
            <ul v-else class="inventory-list">
              <li
                v-for="plugin in plugins"
                :key="plugin.id"
                class="inventory-item"
              >
                <span class="inventory-item__name">
                  {{ plugin.name || plugin.id }}
                </span>
                <span v-if="extensionMeta(plugin)" class="inventory-item__meta">
                  {{ extensionMeta(plugin) }}
                </span>
              </li>
            </ul>

            <span
              class="inventory-count"
              :aria-label="`${plugins.length} 个生效插件`"
            >
              {{ pluginsLoading || pluginsError ? "—" : plugins.length }}
            </span>
          </div>
        </section>
      </div>
    </m3e-card>
  </section>
</template>
