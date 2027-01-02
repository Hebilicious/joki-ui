import type { VaporComponent } from "@vue/runtime-vapor";
import type { Component } from "vue";

export type Renderable = Component | VaporComponent;

// Vue 3.6.0-rc.21 `ComponentFlags.DYNAMIC_PROPS`: tracks dynamic prop keys, including keys absent at mount.
export const DYNAMIC_PROPS = 8;

/**
 * A project that compiles its single-file components in Vapor mode still types each one as a virtual-DOM `Component`.
 */
export function asVaporComponent(component: Renderable): VaporComponent {
  // SAFETY: Every component this library mounts is compiled in Vapor mode, so it is a VaporComponent at runtime.
  return component as VaporComponent;
}
