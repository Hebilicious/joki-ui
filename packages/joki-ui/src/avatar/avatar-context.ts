import type { InjectionKey } from "vue";

export type AvatarLoadingStatus = "idle" | "loading" | "loaded" | "error";

/** Extensible interaction reason union; new members may be added in minor 1.x releases. */
export type AvatarLoadingStatusChangeReason = "image-load" | "image-error" | "src-change" | (string & {});

export interface AvatarLoadingStatusChangeDetails {
  readonly reason: AvatarLoadingStatusChangeReason;
  readonly event?: Event | undefined;
}

export interface AvatarFamily {
  readonly status: AvatarLoadingStatus;
  readonly delayReady: boolean;
  bindImage(img: HTMLImageElement): () => void;
  setFallbackDelay(delay: number | null): void;
}

export const AVATAR: InjectionKey<AvatarFamily> = Symbol("joki-avatar");
