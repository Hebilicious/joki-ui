<script setup lang="ts" vapor>
import { JokiTabs, JokiTabsList, JokiTabsPanel, JokiTabsTab } from "joki-ui";
import { PACKAGE_MANAGERS, usePackageManager } from "../package-manager.ts";

const props = defineProps<{
  readonly packages: string;
  readonly npmFlags?: string;
  readonly optionalPackages?: string;
  readonly optionalComment?: string;
  readonly compact?: boolean;
}>();

const pm = usePackageManager();
</script>

<template>
  <div class="install-tabs" :class="{ 'install-tabs-compact': props.compact }">
    <JokiTabs v-model="pm">
      <div class="pm-head" data-search-ignore>
        <JokiTabsList class="pm-list" aria-label="Package manager">
          <JokiTabsTab v-for="entry in PACKAGE_MANAGERS" :key="entry.id" :value="entry.id" class="pm-tab">
            {{ entry.id }}
          </JokiTabsTab>
        </JokiTabsList>
        <button type="button" class="copy-code">
          <span class="sr-only">Install command: </span>
          <span role="status">Copy</span>
        </button>
      </div>

      <JokiTabsPanel v-for="entry in PACKAGE_MANAGERS" :key="entry.id" :value="entry.id" class="pm-panel">
        <pre data-language="sh"><code><span class="pm-bin">{{ entry.id }}</span> <span class="pm-verb">{{ entry.verb }}</span><template v-if="entry.id === 'npm' && props.npmFlags"> {{ props.npmFlags }}</template> {{ props.packages }}<span v-if="props.optionalPackages">
<span class="pm-comment">{{ props.optionalComment }}</span>
<span class="pm-bin">{{ entry.id }}</span> <span class="pm-verb">{{ entry.verb }}</span> {{ props.optionalPackages }}</span></code></pre>
      </JokiTabsPanel>
    </JokiTabs>
  </div>
</template>
