<script setup lang="ts">
import {
  JokiNavigationMenu,
  JokiNavigationMenuContent,
  JokiNavigationMenuIndicator,
  JokiNavigationMenuItem,
  JokiNavigationMenuLink,
  JokiNavigationMenuList,
  JokiNavigationMenuTrigger,
  JokiNavigationMenuViewport,
  type NavigationMenuValueChangeDetails,
  type NavigationMenuOrientation,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | null | undefined;
    readonly defaultValue?: string | null;
    readonly orientation?: NavigationMenuOrientation;
    readonly openOnHover?: boolean;
    readonly openDelay?: number;
    readonly closeDelay?: number;
    readonly closeOnSelect?: boolean;
    readonly linkCloseOnSelect?: boolean | undefined;
    readonly viewport?: boolean;
    readonly indicator?: boolean;
    readonly followHover?: boolean;
    readonly keepMounted?: boolean;
    readonly hiddenUntilFound?: boolean;
    readonly disabledTrigger?: boolean;
    readonly editableInPanel?: boolean;
    readonly animatedExit?: boolean;
    readonly widePanel?: boolean;
    readonly nested?: boolean;
    readonly cancelValue?: string | null | undefined;
  }>(),
  {
    modelValue: undefined,
    defaultValue: null,
    orientation: "horizontal",
    openOnHover: true,
    openDelay: 50,
    closeDelay: 50,
    closeOnSelect: true,
    linkCloseOnSelect: undefined,
    viewport: true,
    indicator: false,
    followHover: false,
    keepMounted: false,
    hiddenUntilFound: false,
    disabledTrigger: false,
    editableInPanel: false,
    animatedExit: false,
    widePanel: false,
    nested: false,
    cancelValue: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string | null];
  valueChange: [value: string | null, reason: string];
  openChangeComplete: [open: boolean];
  nestedChange: [value: string | null, reason: string];
}>();

function onValueChange(value: string | null, details: NavigationMenuValueChangeDetails): void {
  if (props.cancelValue !== undefined && value === props.cancelValue) {
    details.cancel();
  }
  emit("valueChange", value, details.reason);
}

function onNestedChange(value: string | null, details: NavigationMenuValueChangeDetails): void {
  emit("nestedChange", value, details.reason);
}
</script>

<template>
  <div class="nav-fixture">
    <button type="button" class="before-button">Before</button>
    <JokiNavigationMenu
      aria-label="Main"
      class="nav-root"
      :model-value="props.modelValue"
      :default-value="props.defaultValue"
      :orientation="props.orientation"
      :open-on-hover="props.openOnHover"
      :open-delay="props.openDelay"
      :close-delay="props.closeDelay"
      :close-on-select="props.closeOnSelect"
      @update:model-value="(val) => emit('update:modelValue', val)"
      @value-change="onValueChange"
      @open-change-complete="(open) => emit('openChangeComplete', open)"
    >
      <JokiNavigationMenuList class="nav-list">
        <JokiNavigationMenuItem value="products">
          <JokiNavigationMenuTrigger class="nav-trigger">Products</JokiNavigationMenuTrigger>
          <JokiNavigationMenuContent
            :class="[
              'nav-content',
              props.widePanel ? 'nav-content--wide' : '',
              props.animatedExit ? 'nav-content--animated' : '',
            ]"
            :keep-mounted="props.keepMounted"
            :hidden-until-found="props.hiddenUntilFound"
          >
            <input v-if="props.editableInPanel" type="text" aria-label="Filter products" />
            <input v-if="props.editableInPanel" type="checkbox" aria-label="In stock" />
            <JokiNavigationMenuLink href="#analytics" :close-on-select="props.linkCloseOnSelect" @click.prevent>
              Analytics
            </JokiNavigationMenuLink>
            <JokiNavigationMenuLink href="#storage" :close-on-select="props.linkCloseOnSelect" @click.prevent>
              Storage
            </JokiNavigationMenuLink>
            <JokiNavigationMenu
              v-if="props.nested"
              class="nested-nav"
              :open-delay="0"
              :close-delay="0"
              @value-change="onNestedChange"
            >
              <JokiNavigationMenuList>
                <JokiNavigationMenuItem value="sdk">
                  <JokiNavigationMenuTrigger>SDKs</JokiNavigationMenuTrigger>
                  <JokiNavigationMenuContent>
                    <JokiNavigationMenuLink href="#vue-sdk" @click.prevent>Vue SDK</JokiNavigationMenuLink>
                  </JokiNavigationMenuContent>
                </JokiNavigationMenuItem>
              </JokiNavigationMenuList>
            </JokiNavigationMenu>
          </JokiNavigationMenuContent>
        </JokiNavigationMenuItem>

        <JokiNavigationMenuItem value="guides">
          <JokiNavigationMenuTrigger class="nav-trigger">Guides</JokiNavigationMenuTrigger>
          <JokiNavigationMenuContent
            :class="[
              'nav-content',
              'nav-content--tall',
              props.animatedExit ? 'nav-content--animated' : '',
            ]"
            :keep-mounted="props.keepMounted"
            :hidden-until-found="props.hiddenUntilFound"
          >
            <JokiNavigationMenuLink href="#quickstart" :close-on-select="props.linkCloseOnSelect" @click.prevent>
              Quickstart
            </JokiNavigationMenuLink>
            <JokiNavigationMenuLink href="#ssr" :close-on-select="props.linkCloseOnSelect" @click.prevent>
              SSR Guide
            </JokiNavigationMenuLink>
          </JokiNavigationMenuContent>
        </JokiNavigationMenuItem>

        <JokiNavigationMenuItem v-if="props.disabledTrigger" value="legacy">
          <JokiNavigationMenuTrigger class="nav-trigger" disabled>Legacy</JokiNavigationMenuTrigger>
          <JokiNavigationMenuContent class="nav-content">
            <JokiNavigationMenuLink href="#v1" @click.prevent>v1</JokiNavigationMenuLink>
          </JokiNavigationMenuContent>
        </JokiNavigationMenuItem>

        <JokiNavigationMenuItem value="pricing">
          <JokiNavigationMenuLink class="nav-link" href="#pricing" current @click.prevent>
            Pricing
          </JokiNavigationMenuLink>
        </JokiNavigationMenuItem>
      </JokiNavigationMenuList>

      <JokiNavigationMenuIndicator v-if="props.indicator" class="nav-indicator" :follow-hover="props.followHover" />
      <JokiNavigationMenuViewport
        v-if="props.viewport"
        :class="['nav-viewport', props.animatedExit ? 'nav-viewport--animated' : '']"
      />
    </JokiNavigationMenu>
    <button type="button" class="after-button">After</button>
  </div>
</template>

<style>
.nav-fixture {
  padding: 20px;
}

.nav-root {
  position: relative;
}

.nav-list {
  display: flex;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.nav-root[data-orientation="vertical"] .nav-list {
  flex-direction: column;
  width: 160px;
}

.nav-trigger,
.nav-link {
  display: inline-flex;
  align-items: center;
  padding: 8px 16px;
}

.nav-viewport {
  width: var(--joki-navigation-menu-viewport-width);
  height: var(--joki-navigation-menu-viewport-height);
  border: 2px solid #999;
  box-sizing: border-box;
  background: #fff;
}

.nav-content {
  display: flex;
  flex-direction: column;
  width: 200px;
  height: 100px;
  padding: 8px;
  box-sizing: border-box;
  background: #fff;
}

.nav-content--wide {
  width: 480px;
  height: 160px;
}

.nav-content--tall {
  width: 260px;
  height: 180px;
}

.nav-indicator {
  position: absolute;
  pointer-events: none;
  left: var(--joki-navigation-menu-active-item-left, 0px);
  top: var(--joki-navigation-menu-active-item-top, 0px);
  width: var(--joki-navigation-menu-active-item-width, 0px);
  height: var(--joki-navigation-menu-active-item-height, 0px);
}

.after-button {
  margin-top: 220px;
}

@keyframes nav-exit {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

.nav-viewport--animated[data-state="closed"] {
  animation: nav-exit 2s linear forwards;
}

.nav-content--animated[data-state="closed"] {
  animation: nav-exit 2s linear forwards;
}
</style>
