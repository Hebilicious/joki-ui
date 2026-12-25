/* Menubar: a row or column of JokiMenu instances with one tab stop, roving arrows, typeahead,
   hover switching with a diagonal safe-area corridor, and keyboard transitions across open menus.

   The roving stop rule, held disabled-trigger hover mode, aiming safe area and open-menu arrow
   switching follow the design of ui-sdk's menubar (https://github.com/vercel-labs/ui,
   packages/core/src/components/menubar/menubar.ts, commit c4d98a8).
   ui-sdk is Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0:
   https://www.apache.org/licenses/LICENSE-2.0 */

import { useActorRef, useSelector } from "@xstate/vue";
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from "vue";
import { createSafeArea } from "../shared/hover-intent.js";
import { isRightToLeft, rovingStep, rovingTarget, tabStopIndex } from "../shared/roving-focus.js";
import { createTypeahead, isTypeaheadKey } from "../shared/typeahead.js";
import type { MenubarFamily, MenubarMember, MenubarOrientation } from "./menubar-context.js";
import { menubarMachine } from "./menubar-machine.js";

export interface JokiMenubarOptions {
  readonly root: ShallowRef<HTMLElement | null>;
  readonly orientation: () => MenubarOrientation;
  readonly loop: () => boolean;
  readonly disabled: () => boolean;
}

interface RegisteredEntry {
  readonly key: string;
  readonly member: MenubarMember;
}

interface OrderedTrigger {
  readonly key: string;
  readonly el: HTMLElement;
  readonly member: MenubarMember;
}

export function useJokiMenubar(options: JokiMenubarOptions) {
  const members = new Map<string, MenubarMember>();
  const registered = shallowRef<readonly RegisteredEntry[]>([]);
  const mounted = shallowRef(false);
  const typeahead = createTypeahead();
  const aim = createSafeArea();
  let pointerOn: string | null = null;

  const actor = useActorRef(menubarMachine, {
    input: {
      openMember: (key, focus) => members.get(key)?.open(focus),
      closeMember: (key, focus) => members.get(key)?.close(focus),
      focusTrigger: (key) => members.get(key)?.trigger()?.focus({ preventScroll: true }),
      stopAim: () => aim.stop(),
    },
  });
  const stop = useSelector(actor, (snapshot) => snapshot.context.stop);
  const openKey = useSelector(actor, (snapshot) =>
    snapshot.matches("open") ? snapshot.context.activeKey : null,
  );
  const send: typeof actor.send = (event) => {
    if (actor.getSnapshot().status === "active") actor.send(event);
  };

  onMounted(() => {
    mounted.value = true;
  });

  onBeforeUnmount(() => {
    aim.stop();
  });

  const isMemberDisabled = (member: MenubarMember) => options.disabled() || member.disabled();

  const tabStop = computed<string | null>(() => {
    const list = registered.value;
    if (list.length === 0) return null;
    const barDisabled = options.disabled();
    const remembered = stop.value === null ? -1 : list.findIndex((entry) => entry.key === stop.value);
    if (remembered !== -1) return list[remembered]!.key;
    const candidates = list.map((entry) => ({ disabled: !barDisabled && entry.member.disabled() }));
    const index = tabStopIndex(candidates, -1);
    if (index !== -1) return list[index]!.key;
    return mounted.value ? list[0]!.key : null;
  });

  function orderedTriggers(): OrderedTrigger[] {
    const rootEl = options.root.value;
    if (rootEl === null) return [];
    const byElement = new Map<HTMLElement, OrderedTrigger>();
    for (const [key, member] of members) {
      const el = member.trigger();
      if (el !== null) byElement.set(el, { key, el, member });
    }
    const ordered: OrderedTrigger[] = [];
    for (const el of rootEl.querySelectorAll<HTMLElement>('[role="menuitem"]')) {
      const entry = byElement.get(el);
      if (entry !== undefined) ordered.push(entry);
    }
    return ordered;
  }

  function moveTo(next: OrderedTrigger, openNext: boolean): void {
    if (openNext && !isMemberDisabled(next.member)) {
      send({ type: "OPEN", key: next.key, focus: "first" });
      return;
    }
    send({ type: "MOVE_FOCUS", key: next.key });
  }

  function focus(): void {
    const key = tabStop.value;
    if (key === null) return;
    members.get(key)?.trigger()?.focus({ preventScroll: true });
  }

  watch(options.disabled, (disabled) => {
    if (disabled) send({ type: "CLOSE", focus: true });
  });

  function hoverTrigger(key: string, event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    const member = members.get(key);
    if (!member) return;
    pointerOn = key;
    if (aim.active()) {
      const rested = () => {
        if (pointerOn === key) hoverTrigger(key, event);
      };
      if (aim.contains({ x: event.clientX, y: event.clientY }, rested)) return;
    }
    send({ type: "HOVER", key, disabled: isMemberDisabled(member) });
  }

  const family: MenubarFamily = {
    orientation: options.orientation,
    disabled: options.disabled,
    openKey: () => openKey.value,
    isTabStop: (key) => tabStop.value === key,
    onTrigger: (target) => {
      for (const member of members.values()) {
        if (member.trigger()?.contains(target)) return true;
      }
      return false;
    },
    register(key, member) {
      members.set(key, member);
      registered.value = [...registered.value, { key, member }];
      if (member.isOpen() && !isMemberDisabled(member)) {
        send({ type: "EXTERNAL_OPEN", key });
      }
      return () => {
        if (members.get(key) === member) members.delete(key);
        registered.value = registered.value.filter((entry) => entry.key !== key);
        if (pointerOn === key) pointerOn = null;
        send({ type: "UNREGISTER", key });
      };
    },
    onMenuOpenChange(key, isOpen) {
      send(isOpen ? { type: "EXTERNAL_OPEN", key } : { type: "SYNC_CLOSED", key });
    },
    handleTriggerFocus(key) {
      send({ type: "REMEMBER", key });
    },
    handleTriggerBlur(key) {
      send({ type: "RELEASE_HELD", key });
    },
    handleTriggerClick(key) {
      const member = members.get(key);
      if (!member) return;
      send({ type: "PRESS_TRIGGER", key, disabled: isMemberDisabled(member) });
    },
    handleTriggerKeydown(key, event) {
      const member = members.get(key);
      const el = member?.trigger();
      if (!member || !el) return;

      if (event.key === "Escape") {
        send({ type: "RELEASE_HELD", key });
        if (member.isOpen()) {
          event.preventDefault();
          event.stopPropagation();
          send({ type: "CLOSE", focus: true });
        }
        return;
      }

      const wasOpen = member.isOpen();
      const step =
        event.defaultPrevented || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey
          ? undefined
          : rovingStep(event.key, options.orientation(), isRightToLeft(el));

      if (step !== undefined) {
        const ordered = orderedTriggers();
        const current = ordered.find((entry) => entry.key === key);
        const next = rovingTarget(ordered, current, step, options.loop());
        event.preventDefault();
        if (next && next.key !== key) moveTo(next, wasOpen);
        return;
      }

      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

      if (isTypeaheadKey(event) && event.key !== " ") {
        const ordered = orderedTriggers();
        const start = Math.max(0, ordered.findIndex((entry) => entry.key === key));
        const labels = ordered.map((entry) => entry.el.textContent?.trim() ?? null);
        const found = typeahead.find(event.key, labels, start);
        if (found === undefined) return;
        event.preventDefault();
        const target = ordered[found];
        if (target) moveTo(target, wasOpen);
        return;
      }

      if (isMemberDisabled(member)) return;

      const vertical = options.orientation() === "vertical";
      const openFirst =
        (vertical ? event.key === (isRightToLeft(el) ? "ArrowLeft" : "ArrowRight") : event.key === "ArrowDown") ||
        event.key === "Enter" ||
        event.key === " ";
      const openLast = !vertical && event.key === "ArrowUp";

      if (!openFirst && !openLast) return;
      event.preventDefault();
      if ((event.key === "Enter" || event.key === " ") && wasOpen) {
        send({ type: "CLOSE", focus: true });
        return;
      }
      send({ type: "OPEN", key, focus: openLast ? "last" : "first" });
    },
    handleTriggerPointerenter(key, event) {
      hoverTrigger(key, event);
    },
    handleTriggerPointermove(key, event) {
      if (aim.active()) hoverTrigger(key, event);
    },
    handleTriggerPointerleave(key, event) {
      if (pointerOn === key) pointerOn = null;
      if (event.pointerType === "touch") return;
      if (openKey.value !== key) return;
      const panel = members.get(key)?.panel();
      if (!panel) return;
      aim.start({ x: event.clientX, y: event.clientY }, panel, options.orientation() === "vertical" ? "x" : "y");
    },
    handleMenuEnter() {
      aim.stop();
    },
    handleMenuArrow(key, by) {
      if (options.orientation() === "vertical") {
        if (by !== -1) return false;
        send({ type: "CLOSE", focus: true });
        return true;
      }
      const ordered = orderedTriggers();
      const current = ordered.find((entry) => entry.key === key);
      const next = rovingTarget(ordered, current, by, options.loop());
      if (next && next.key !== key) {
        moveTo(next, true);
      }
      return true;
    },
  };

  return {
    family,
    open: () => openKey.value !== null,
    focus,
    get root() {
      const orientation = options.orientation();
      const disabled = options.disabled();
      return {
        role: "menubar",
        "aria-orientation": orientation,
        "data-orientation": orientation,
        "data-state": openKey.value !== null ? "open" : "closed",
        "data-disabled": disabled ? "" : undefined,
      };
    },
  };
}
