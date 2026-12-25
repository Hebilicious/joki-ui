<script setup lang="ts">
import {
  JokiNavigationMenu,
  JokiNavigationMenuContent,
  JokiNavigationMenuItem,
  JokiNavigationMenuLink,
  JokiNavigationMenuList,
  JokiNavigationMenuTrigger,
  JokiNavigationMenuViewport,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly modelValue?: string | null;
  }>(),
  { modelValue: null },
);

const emit = defineEmits<{
  "update:modelValue": [value: string | null];
}>();
</script>

<template>
  <div>
    <JokiNavigationMenu
      aria-label="Site"
      :model-value="props.modelValue"
      :delay="0"
      :close-delay="0"
      @update:model-value="(val) => emit('update:modelValue', val)"
    >
      <JokiNavigationMenuList style="display: flex; gap: 8px; list-style: none; padding: 0; margin: 0">
        <JokiNavigationMenuItem value="products">
          <JokiNavigationMenuTrigger>Products</JokiNavigationMenuTrigger>
          <JokiNavigationMenuContent>
            <JokiNavigationMenuLink href="#analytics" @click.prevent>Analytics</JokiNavigationMenuLink>
            <JokiNavigationMenuLink href="#storage" @click.prevent>Storage</JokiNavigationMenuLink>
          </JokiNavigationMenuContent>
        </JokiNavigationMenuItem>

        <JokiNavigationMenuItem value="guides">
          <JokiNavigationMenuTrigger>Guides</JokiNavigationMenuTrigger>
          <JokiNavigationMenuContent>
            <JokiNavigationMenuLink href="#quickstart" @click.prevent>Quickstart</JokiNavigationMenuLink>
          </JokiNavigationMenuContent>
        </JokiNavigationMenuItem>

        <JokiNavigationMenuItem value="legacy">
          <JokiNavigationMenuTrigger disabled>Legacy</JokiNavigationMenuTrigger>
          <JokiNavigationMenuContent>
            <JokiNavigationMenuLink href="#old" @click.prevent>Old</JokiNavigationMenuLink>
          </JokiNavigationMenuContent>
        </JokiNavigationMenuItem>

        <JokiNavigationMenuItem value="pricing">
          <JokiNavigationMenuLink href="#pricing" current @click.prevent>Pricing</JokiNavigationMenuLink>
        </JokiNavigationMenuItem>
      </JokiNavigationMenuList>
      <JokiNavigationMenuViewport />
    </JokiNavigationMenu>
    <button type="button" style="margin-top: 200px">Outside</button>
  </div>
</template>
