<script setup lang="ts">
import {
  JokiNavigationMenu,
  JokiNavigationMenuContent,
  JokiNavigationMenuItem,
  JokiNavigationMenuList,
  JokiNavigationMenuTrigger,
} from "../../../src/index.js";
</script>

<template>
  <JokiNavigationMenu aria-label="Punctuated">
    <JokiNavigationMenuList>
      <JokiNavigationMenuItem value="a/b">
        <JokiNavigationMenuTrigger>Slash</JokiNavigationMenuTrigger>
        <JokiNavigationMenuContent keep-mounted>Slash panel</JokiNavigationMenuContent>
      </JokiNavigationMenuItem>
      <JokiNavigationMenuItem value="a_b">
        <JokiNavigationMenuTrigger>Underscore</JokiNavigationMenuTrigger>
        <JokiNavigationMenuContent keep-mounted>Underscore panel</JokiNavigationMenuContent>
      </JokiNavigationMenuItem>
    </JokiNavigationMenuList>
  </JokiNavigationMenu>
</template>
