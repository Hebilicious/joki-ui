import { cleanup, render, withProps } from "@joki-ui/vapor-testing";
import { assertTestCoverage, createSut, propertyTest, testPaths } from "@xstate/test";
import * as fc from "fast-check";
import { afterAll, afterEach, beforeAll, describe, test, vi } from "vite-plus/test";
import { nextTick, shallowRef } from "vue";

import type { AvatarLoadingStatus } from "../../src/avatar/avatar-machine.ts";
import { avatarModel } from "./avatar.model.ts";
import AvatarCard from "./fixtures/AvatarCard.vue";

interface AvatarObservation {
  readonly rootState: string | null;
  readonly imageMounted: boolean;
  readonly imageVisible: boolean;
  readonly fallbackVisible: boolean;
  readonly lastReported: AvatarLoadingStatus | null;
}

const CACHED_AVATAR_URL = `/__joki-avatar/ada.png?cache=1&tag=mbt-cached-${Math.random().toString(36).slice(2, 8)}`;

let gateCounter = 0;
function nextGate(prefix: string): string {
  gateCounter += 1;
  return `mbt-${prefix}-${gateCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

async function releaseGate(gate: string): Promise<void> {
  await fetch(`/__joki-avatar/release?gate=${encodeURIComponent(gate)}`);
}

function waitForImageEvent(img: HTMLImageElement, type: "load" | "error"): Promise<void> {
  return new Promise((resolve) => {
    img.addEventListener(type, () => resolve(), { once: true });
  });
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await nextTick();
  await Promise.resolve();
  await nextTick();
}

// Blink's MemoryCache drops unreferenced ImageResource entries under memory pressure, so pin the
// preloaded element across all tests in this file to keep CACHED_AVATAR_URL synchronously complete.
let cachedPreloader: HTMLImageElement | null = null;

beforeAll(async () => {
  const preloader = new Image();
  await new Promise<void>((resolve, reject) => {
    preloader.addEventListener("load", () => resolve(), { once: true });
    preloader.addEventListener("error", () => reject(new Error("Failed to warm cached avatar image")), {
      once: true,
    });
    preloader.src = CACHED_AVATAR_URL;
  });
  await preloader.decode();
  cachedPreloader = preloader;
});

afterAll(() => {
  cachedPreloader?.removeAttribute("src");
  cachedPreloader = null;
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

function createAvatarSut() {
  return createSut(avatarModel, {
    create: () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const showImage = shallowRef(false);
      const src = shallowRef<string | undefined>(undefined);
      let lastReported: AvatarLoadingStatus | null = null;
      let activeGate: { readonly id: string; readonly kind: "valid" | "broken" } | null = null;
      const openGates: string[] = [];

      const view = render(
        withProps(AvatarCard, () => ({
          showImage: showImage.value,
          src: src.value,
          delay: 600,
          onStatusChange: (status: AvatarLoadingStatus) => {
            lastReported = status;
          },
        })),
      );

      const currentImg = () => view.container.querySelector<HTMLImageElement>(".avatar-image");

      return {
        events: {
          START_VALID: async () => {
            const id = nextGate("valid");
            openGates.push(id);
            activeGate = { id, kind: "valid" };
            src.value = `/__joki-avatar/ada.png?gate=${id}`;
            showImage.value = true;
          },
          START_BROKEN: async () => {
            const id = nextGate("broken");
            openGates.push(id);
            activeGate = { id, kind: "broken" };
            src.value = `/__joki-avatar/missing.png?gate=${id}`;
            showImage.value = true;
          },
          RESOLVE_LOAD: async () => {
            if (activeGate === null || activeGate.kind !== "valid") return;
            const img = currentImg();
            if (img === null) return;
            const gateId = activeGate.id;
            activeGate = null;
            const done = waitForImageEvent(img, "load");
            await releaseGate(gateId);
            await done;
          },
          RESOLVE_ERROR: async () => {
            if (activeGate === null || activeGate.kind !== "broken") return;
            const img = currentImg();
            if (img === null) return;
            const gateId = activeGate.id;
            activeGate = null;
            const done = waitForImageEvent(img, "error");
            await releaseGate(gateId);
            await done;
          },
          CLEAR_SRC: async () => {
            activeGate = null;
            src.value = "";
            showImage.value = true;
          },
          REMOVE_IMAGE: async () => {
            activeGate = null;
            showImage.value = false;
            src.value = undefined;
          },
          MOUNT_CACHED: async () => {
            activeGate = null;
            src.value = CACHED_AVATAR_URL;
            showImage.value = true;
          },
          ELAPSE_DELAY: async () => {
            await vi.advanceTimersByTimeAsync(600);
          },
        },
        settle: async () => {
          await flushMicrotasks();
        },
        read: (): AvatarObservation => {
          const root = view.container.querySelector<HTMLElement>(".avatar");
          const img = currentImg();
          const fallback = view.container.querySelector<HTMLElement>(".avatar-fallback");
          return {
            rootState: root?.getAttribute("data-state") ?? null,
            imageMounted: img !== null,
            imageVisible: img !== null && img.getAttribute("aria-hidden") !== "true" && img.style.opacity !== "0",
            fallbackVisible: fallback !== null,
            lastReported,
          };
        },
        dispose: async () => {
          view.unmount();
          cleanup();
          vi.useRealTimers();
          await Promise.all(openGates.map((id) => releaseGate(id)));
        },
      };
    },
    projectModel: (snapshot): AvatarObservation => {
      const status: AvatarLoadingStatus = snapshot.matches("loading")
        ? "loading"
        : snapshot.matches("loaded")
          ? "loaded"
          : snapshot.matches("error")
            ? "error"
            : "idle";
      const imageMounted = status !== "idle";
      const { delayReady, lastReported } = snapshot.context;
      return {
        rootState: status,
        imageMounted,
        imageVisible: imageMounted && status === "loaded",
        fallbackVisible: status !== "loaded" && delayReady,
        lastReported,
      };
    },
  });
}

describe("JokiAvatar model-based tests", () => {
  test("covers loading, error, recovery, src changes while loaded, cached mount, fallback delay, and image removal", async () => {
    const { coverage } = await testPaths(avatarModel, {
      serializeState: (snapshot) =>
        JSON.stringify({
          value: snapshot.value,
          inFlight: snapshot.context.inFlight,
          delayReady: snapshot.context.delayReady,
          lastReported: snapshot.context.lastReported,
        }),
      cover: {
        requirements: {
          "slow image loads before delay elapses without ever showing fallback": [
            ({ event }) => event.type === "START_VALID",
            ({ event }) => event.type === "RESOLVE_LOAD",
            ({ event }) => event.type === "ELAPSE_DELAY",
          ],
          "fallback shows after delay while loading and hides once image loads": [
            ({ event }) => event.type === "START_VALID",
            ({ event }) => event.type === "ELAPSE_DELAY",
            ({ event }) => event.type === "RESOLVE_LOAD",
          ],
          "loaded image stays visible during a slow src change until the new source loads": [
            ({ event }) => event.type === "START_VALID",
            ({ event }) => event.type === "RESOLVE_LOAD",
            ({ event }) => event.type === "ELAPSE_DELAY",
            ({ event }) => event.type === "START_VALID",
            ({ event }) => event.type === "RESOLVE_LOAD",
          ],
          "loaded image falls back when a new source fails and recovers on a valid source": [
            ({ event }) => event.type === "MOUNT_CACHED",
            ({ event }) => event.type === "ELAPSE_DELAY",
            ({ event }) => event.type === "START_BROKEN",
            ({ event }) => event.type === "RESOLVE_ERROR",
            ({ event }) => event.type === "START_VALID",
            ({ event }) => event.type === "RESOLVE_LOAD",
          ],
          "clearing src transitions to error and removing the image returns to idle": [
            ({ event }) => event.type === "MOUNT_CACHED",
            ({ event }) => event.type === "ELAPSE_DELAY",
            ({ event }) => event.type === "CLEAR_SRC",
            ({ event }) => event.type === "REMOVE_IMAGE",
          ],
        },
      },
      sut: createAvatarSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });

  test("random interleavings of image sources, load/error settlement, removal, cached mounts, and delay match the model", async () => {
    const { coverage } = await propertyTest(avatarModel, {
      seed: 2026,
      numRuns: 15,
      maxCommands: 10,
      events: {
        START_VALID: { generate: fc.constant({}), offModel: "unsendable" },
        START_BROKEN: { generate: fc.constant({}), offModel: "unsendable" },
        RESOLVE_LOAD: { generate: fc.constant({}), offModel: "unsendable" },
        RESOLVE_ERROR: { generate: fc.constant({}), offModel: "unsendable" },
        CLEAR_SRC: { generate: fc.constant({}), offModel: "unsendable" },
        REMOVE_IMAGE: { generate: fc.constant({}), offModel: "unsendable" },
        MOUNT_CACHED: { generate: fc.constant({}), offModel: "unsendable" },
        ELAPSE_DELAY: { generate: fc.constant({}), offModel: "ignored" },
      },
      sut: createAvatarSut(),
    });

    assertTestCoverage(coverage, { stateNodes: 1, sutComparisons: 1 });
  });
});
