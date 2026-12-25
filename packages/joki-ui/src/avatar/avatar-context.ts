import type { InjectionKey } from "vue";
import type { AvatarLoadingStatus } from "./avatar-machine.js";

export interface AvatarFamily {
  readonly status: AvatarLoadingStatus;
  readonly delayReady: boolean;
  bindImage(img: HTMLImageElement): () => void;
  setFallbackDelay(delay: number | null): void;
}

export const AVATAR: InjectionKey<AvatarFamily> = Symbol("joki-avatar");
