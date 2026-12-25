import { useActorRef, useSelector } from "@xstate/vue";
import { onMounted, onScopeDispose } from "vue";
import type { AvatarFamily } from "./avatar-context.js";
import {
  avatarMachine,
  hasImageSource,
  imageStatus,
  normalizeFallbackDelay,
  readAvatarStatus,
  type AvatarLoadingStatus,
  type AvatarLoadingStatusChangeDetails,
} from "./avatar-machine.js";

export interface JokiAvatarOptions {
  readonly onLoadingStatusChange?: (
    status: AvatarLoadingStatus,
    details: AvatarLoadingStatusChangeDetails,
  ) => void;
}

const IMAGE_SOURCE_ATTRIBUTES = ["src", "srcset", "sizes", "crossorigin"];

export function useJokiAvatar(options: JokiAvatarOptions = {}): AvatarFamily {
  let mounted = false;
  let disposed = false;
  let currentImage: HTMLImageElement | null = null;
  const fallbackDelays = new Map<symbol, number>();

  const actor = useActorRef(avatarMachine, {
    input: {
      onLoadingStatusChange: (status, details) => {
        options.onLoadingStatusChange?.(status, details);
      },
    },
  });

  const status = useSelector(actor, readAvatarStatus);
  const delayReady = useSelector(actor, (snapshot) => snapshot.matches({ fallback: "ready" }));

  function syncImageStatus(img: HTMLImageElement): void {
    const next = imageStatus(img, hasImageSource(img));
    if (next === "loading") {
      actor.send({ type: "IMAGE_LOADING" });
    } else if (next === "loaded") {
      actor.send({ type: "IMAGE_LOADED" });
    } else {
      actor.send({ type: "IMAGE_ERROR" });
    }
  }

  function syncFallbackDelay(): void {
    if (!mounted || disposed || fallbackDelays.size === 0) return;
    let maxDelay = 0;
    for (const delay of fallbackDelays.values()) {
      if (delay > maxDelay) maxDelay = delay;
    }
    actor.send({ type: "CONFIGURE_FALLBACK", delay: maxDelay });
  }

  // Registered after `useActorRef`, so `actor.start()` has already run when this hook executes.
  onMounted(() => {
    mounted = true;
    syncFallbackDelay();
    if (currentImage !== null) {
      syncImageStatus(currentImage);
    }
  });

  onScopeDispose(() => {
    disposed = true;
    currentImage = null;
    fallbackDelays.clear();
  });

  function bindImage(img: HTMLImageElement): () => void {
    currentImage = img;
    const onLoad = (event: Event) => {
      if (!mounted || disposed || currentImage !== img) return;
      actor.send({ type: "IMAGE_LOADED", event });
    };
    const onError = (event: Event) => {
      if (!mounted || disposed || currentImage !== img) return;
      actor.send({ type: "IMAGE_ERROR", event });
    };
    const observer = new MutationObserver(() => {
      if (!mounted || disposed || currentImage !== img) return;
      syncImageStatus(img);
    });

    img.addEventListener("load", onLoad);
    img.addEventListener("error", onError);
    observer.observe(img, { attributeFilter: IMAGE_SOURCE_ATTRIBUTES });

    if (mounted && !disposed) {
      syncImageStatus(img);
    }

    return () => {
      img.removeEventListener("load", onLoad);
      img.removeEventListener("error", onError);
      observer.disconnect();
      if (currentImage === img) {
        currentImage = null;
        // Keyed replacements mount the next `<img>` in the same task; avoid a spurious `idle` flicker.
        queueMicrotask(() => {
          if (!disposed && mounted && currentImage === null) {
            actor.send({ type: "IMAGE_REMOVED" });
          }
        });
      }
    };
  }

  function registerFallback(delay: number) {
    const id = Symbol("joki-avatar-fallback");
    fallbackDelays.set(id, normalizeFallbackDelay(delay));
    syncFallbackDelay();

    return {
      update(nextDelay: number) {
        if (!fallbackDelays.has(id)) return;
        fallbackDelays.set(id, normalizeFallbackDelay(nextDelay));
        syncFallbackDelay();
      },
      unregister() {
        if (fallbackDelays.delete(id)) {
          syncFallbackDelay();
        }
      },
    };
  }

  return {
    get status() {
      return status.value;
    },
    get delayReady() {
      return delayReady.value;
    },
    bindImage,
    registerFallback,
  };
}
