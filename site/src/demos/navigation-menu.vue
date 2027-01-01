<script setup lang="ts" vapor>
import {
  JokiNavigationMenu,
  JokiNavigationMenuContent,
  JokiNavigationMenuItem,
  JokiNavigationMenuLink,
  JokiNavigationMenuList,
  JokiNavigationMenuTrigger,
  JokiNavigationMenuViewport,
} from "joki-ui";
</script>

<template>
  <JokiNavigationMenu aria-label="Example navigation">
    <JokiNavigationMenuList class="jk-row" style="list-style: none; margin: 0; padding: 0">
      <JokiNavigationMenuItem value="overlays">
        <JokiNavigationMenuTrigger class="jk-btn">Overlays ▾</JokiNavigationMenuTrigger>
        <JokiNavigationMenuContent class="jk-stack" style="gap: 4px; width: 220px">
          <JokiNavigationMenuLink href="/components/dialog/" class="jk-item">Dialog</JokiNavigationMenuLink>
          <JokiNavigationMenuLink href="/components/popover/" class="jk-item">Popover</JokiNavigationMenuLink>
          <JokiNavigationMenuLink href="/components/menu/" class="jk-item">Menu</JokiNavigationMenuLink>
        </JokiNavigationMenuContent>
      </JokiNavigationMenuItem>
      <JokiNavigationMenuItem value="guides">
        <JokiNavigationMenuTrigger class="jk-btn">Guides ▾</JokiNavigationMenuTrigger>
        <JokiNavigationMenuContent class="jk-stack" style="gap: 4px; width: 220px">
          <JokiNavigationMenuLink href="/docs/early/" class="jk-item">Before Hydration</JokiNavigationMenuLink>
          <JokiNavigationMenuLink href="/docs/nuxt/" class="jk-item">Nuxt Module</JokiNavigationMenuLink>
          <JokiNavigationMenuLink href="/docs/effect/" class="jk-item">Effect v4</JokiNavigationMenuLink>
        </JokiNavigationMenuContent>
      </JokiNavigationMenuItem>
      <JokiNavigationMenuItem>
        <JokiNavigationMenuLink href="/components/" class="jk-btn">All 53</JokiNavigationMenuLink>
      </JokiNavigationMenuItem>
    </JokiNavigationMenuList>
    <JokiNavigationMenuViewport class="jk-panel" />
  </JokiNavigationMenu>
</template>
