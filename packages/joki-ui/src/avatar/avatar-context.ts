import type { InjectionKey } from "vue";
import type { AvatarLoadingStatus } from "./avatar-machine.js";

export interface AvatarFamily {
  readonly status: AvatarLoadingStatus;
  readonly delayReady: boolean;
  bindImage(img: HTMLImageElement): () => void;
  registerFallback(delay: number): {
    update(nextDelay: number): void;
    unregister(): void;
  };
}

export const AVATAR: InjectionKey<AvatarFamily> = Symbol("joki-avatar");
