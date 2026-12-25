import { cleanup, hydrate, render, renderToHtml, screen, waitFor } from "@joki-ui/vapor-testing";
import { userEvent } from "vite-plus/test/browser";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";

import JokiAvatarFallback from "../../src/avatar/JokiAvatarFallback.vue";
import JokiAvatarImage from "../../src/avatar/JokiAvatarImage.vue";
import type {
  AvatarLoadingStatus,
  AvatarLoadingStatusChangeDetails,
} from "../../src/avatar/avatar-machine.ts";
import AvatarCard from "./fixtures/AvatarCard.vue";
import RemountableAvatar from "./fixtures/RemountableAvatar.vue";

let idCounter = 0;
function uniqueId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

async function releaseGate(gate: string): Promise<void> {
  const response = await fetch(`/__joki-avatar/release?gate=${encodeURIComponent(gate)}`);
  expect(response.ok).toBe(true);
}

async function readRequestLog(tag: string): Promise<Array<{ path: string; referer: string | null }>> {
  const response = await fetch(`/__joki-avatar/log?tag=${encodeURIComponent(tag)}`);
  expect(response.ok).toBe(true);
  const body = (await response.json()) as { requests: Array<{ path: string; referer: string | null }> };
  return body.requests;
}

function waitForImageEvent(img: HTMLImageElement, type: "load" | "error"): Promise<void> {
  return new Promise((resolve) => {
    img.addEventListener(type, () => resolve(), { once: true });
  });
}

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe("JokiAvatar", () => {
  test("an image that loads replaces the fallback and reports loadingStatusChange", async () => {
    const events: Array<{ status: AvatarLoadingStatus; details: AvatarLoadingStatusChangeDetails }> = [];
    const onLoad = vi.fn();
    render(AvatarCard, {
      props: {
        src: `/__joki-avatar/ada.png?tag=${uniqueId("load")}`,
        imageStyle: { borderRadius: "50%" },
        onStatusChange: (status: AvatarLoadingStatus, details: AvatarLoadingStatusChangeDetails) => {
          events.push({ status, details });
        },
        onImageLoad: onLoad,
      },
    });

    const img = await waitFor(() => screen.getByRole("img", { name: "Ada Lovelace" }));
    expect(img.getAttribute("aria-hidden")).toBeNull();
    expect(img.style.opacity).toBe("");
    expect(img.style.position).toBe("");
    expect(img.style.borderRadius).toBe("50%");
    expect(img.getAttribute("data-state")).toBe("loaded");
    expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("loaded");
    expect(document.querySelector(".avatar-fallback")).toBeNull();
    expect(document.querySelector(".avatar-status")?.textContent).toBe("loaded");
    expect(onLoad).toHaveBeenCalledTimes(1);

    const last = events.at(-1);
    expect(last?.status).toBe("loaded");
    expect(last?.details.reason).toBe("image-load");
  });

  test("an image that fails keeps the fallback and hides the broken image from assistive technology", async () => {
    const events: Array<{ status: AvatarLoadingStatus; details: AvatarLoadingStatusChangeDetails }> = [];
    const onError = vi.fn();
    render(AvatarCard, {
      props: {
        src: `/__joki-avatar/missing.png?tag=${uniqueId("error")}`,
        alt: "Grace Hopper",
        initials: "GH",
        onStatusChange: (status: AvatarLoadingStatus, details: AvatarLoadingStatusChangeDetails) => {
          events.push({ status, details });
        },
        onImageError: onError,
      },
    });

    await waitFor(() => expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("error"));
    expect(screen.getByText("GH")).toBeTruthy();
    expect(document.querySelector(".avatar-fallback")?.getAttribute("data-state")).toBe("error");
    expect(screen.queryByRole("img", { name: "Grace Hopper" })).toBeNull();
    const img = document.querySelector<HTMLImageElement>(".avatar-image")!;
    expect(img.getAttribute("aria-hidden")).toBe("true");
    expect(img.style.opacity).toBe("0");
    expect(img.getAttribute("data-state")).toBe("error");
    expect(onError).toHaveBeenCalledTimes(1);

    const last = events.at(-1);
    expect(last?.status).toBe("error");
    expect(last?.details.reason).toBe("image-error");
  });

  test("an image without src or srcset transitions to error and keeps the fallback", async () => {
    render(AvatarCard, {
      props: {
        src: "",
        alt: "Grace Hopper",
        initials: "GH",
      },
    });

    await waitFor(() => expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("error"));
    expect(screen.getByText("GH")).toBeTruthy();
    expect(screen.queryByRole("img", { name: "Grace Hopper" })).toBeNull();
  });

  test("an avatar without JokiAvatarImage stays idle and shows its fallback", async () => {
    render(AvatarCard, {
      props: {
        showImage: false,
        initials: "AT",
      },
    });

    await nextTick();
    expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("idle");
    expect(screen.getByText("AT")).toBeTruthy();
    expect(document.querySelector(".avatar-fallback")?.getAttribute("data-state")).toBe("idle");
    expect(document.querySelector("img")).toBeNull();
  });

  test("a fallback with a delay waits before showing, and a fast image never shows it", async () => {
    const slowGate = uniqueId("slow-delay");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const view = render(AvatarCard, {
      props: {
        src: `/__joki-avatar/ada.png?gate=${slowGate}`,
        alt: "Katherine Johnson",
        initials: "KJ",
        delay: 600,
      },
    });
    await nextTick();

    await vi.advanceTimersByTimeAsync(300);
    await nextTick();
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    await vi.advanceTimersByTimeAsync(300);
    await nextTick();
    expect(screen.getByText("KJ")).toBeTruthy();
    expect(document.querySelector(".avatar-fallback")?.classList.contains("avatar-fallback")).toBe(true);

    const img = document.querySelector<HTMLImageElement>(".avatar-image")!;
    const loaded = waitForImageEvent(img, "load");
    await releaseGate(slowGate);
    await loaded;
    await nextTick();
    expect(document.querySelector(".avatar-fallback")).toBeNull();
    expect(screen.getByRole("img", { name: "Katherine Johnson" })).toBe(img);
    view.unmount();

    const fastGate = uniqueId("fast-delay");
    render(AvatarCard, {
      props: {
        src: `/__joki-avatar/ada.png?gate=${fastGate}`,
        alt: "Katherine Johnson",
        initials: "KJ",
        delay: 600,
      },
    });
    await nextTick();

    const fastImg = document.querySelector<HTMLImageElement>(".avatar-image")!;
    const fastLoaded = waitForImageEvent(fastImg, "load");
    await vi.advanceTimersByTimeAsync(100);
    await nextTick();
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    await releaseGate(fastGate);
    await fastLoaded;
    await nextTick();
    await vi.advanceTimersByTimeAsync(1000);
    await nextTick();
    expect(document.querySelector(".avatar-fallback")).toBeNull();
    expect(screen.getByRole("img", { name: "Katherine Johnson" })).toBe(fastImg);
  });

  test("lowering a pending fallback delay to 0 reveals the fallback immediately", async () => {
    const gate = uniqueId("dynamic-delay");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const view = render(AvatarCard, {
      props: {
        src: `/__joki-avatar/ada.png?gate=${gate}`,
        alt: "Katherine Johnson",
        initials: "KJ",
        delay: 600,
      },
    });
    await nextTick();
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    await view.rerender({ delay: 0 });
    await nextTick();
    expect(screen.getByText("KJ")).toBeTruthy();

    await releaseGate(gate);
  });

  test("unmounting the fallback resets the delay timer so a later delayed fallback waits before showing", async () => {
    const gate = uniqueId("reset-delay");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const view = render(AvatarCard, {
      props: {
        src: `/__joki-avatar/ada.png?gate=${gate}`,
        alt: "Katherine Johnson",
        initials: "KJ",
        delay: 600,
        showFallback: true,
      },
    });
    await nextTick();
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    await vi.advanceTimersByTimeAsync(600);
    await nextTick();
    expect(screen.getByText("KJ")).toBeTruthy();

    await view.rerender({ showFallback: false });
    await nextTick();
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    await view.rerender({ showFallback: true, delay: 600 });
    await nextTick();
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    await vi.advanceTimersByTimeAsync(300);
    await nextTick();
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    await vi.advanceTimersByTimeAsync(300);
    await nextTick();
    expect(screen.getByText("KJ")).toBeTruthy();

    await releaseGate(gate);
  });

  test("keyed replacement of a loaded image keeps loaded status without emitting idle", async () => {
    const src = `/__joki-avatar/ada.png?cache=1&tag=${uniqueId("keyed-swap")}`;
    const statuses: AvatarLoadingStatus[] = [];
    const view = render(AvatarCard, {
      props: {
        src,
        imageKey: 0,
        onStatusChange: (status: AvatarLoadingStatus) => {
          statuses.push(status);
        },
      },
    });

    await waitFor(() => expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeTruthy());
    const countBefore = statuses.length;

    await view.rerender({ imageKey: 1 });
    await nextTick();
    await Promise.resolve();
    await nextTick();

    expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("loaded");
    expect(document.querySelector(".avatar-fallback")).toBeNull();
    expect(statuses.slice(countBefore)).toEqual([]);
  });

  test("removing the image brings the fallback back and reports idle", async () => {
    const events: Array<{ status: AvatarLoadingStatus; details: AvatarLoadingStatusChangeDetails }> = [];
    const view = render(AvatarCard, {
      props: {
        src: `/__joki-avatar/ada.png?tag=${uniqueId("remove")}`,
        onStatusChange: (status: AvatarLoadingStatus, details: AvatarLoadingStatusChangeDetails) => {
          events.push({ status, details });
        },
      },
    });

    await waitFor(() => expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeTruthy());
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    await view.rerender({ showImage: false });
    await waitFor(() => expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("idle"));
    expect(screen.getByText("AL")).toBeTruthy();
    expect(events.at(-1)).toEqual({ status: "idle", details: { reason: "src-change" } });
  });

  test("a new source keeps showing the previous image until it loads, and falls back if it fails or clears", async () => {
    const slowNextGate = uniqueId("next-ok");
    const brokenNextGate = uniqueId("next-err");
    const view = render(AvatarCard, {
      props: {
        src: `/__joki-avatar/ada.png?tag=${uniqueId("initial")}`,
      },
    });

    const img = await waitFor(() => screen.getByRole("img", { name: "Ada Lovelace" }) as HTMLImageElement);
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    const nextSrc = `/__joki-avatar/ada-2.png?gate=${slowNextGate}`;
    await view.rerender({ src: nextSrc });
    await nextTick();

    expect(img.getAttribute("src")).toBe(nextSrc);
    expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("loaded");
    expect(img.getAttribute("aria-hidden")).toBeNull();
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    const loaded = waitForImageEvent(img, "load");
    await releaseGate(slowNextGate);
    await loaded;
    await nextTick();
    expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("loaded");
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    const brokenSrc = `/__joki-avatar/missing.png?gate=${brokenNextGate}`;
    await view.rerender({ src: brokenSrc });
    await nextTick();
    expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("loaded");
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    const errored = waitForImageEvent(img, "error");
    await releaseGate(brokenNextGate);
    await errored;
    await waitFor(() => expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("error"));
    expect(screen.getByText("AL")).toBeTruthy();
    expect(screen.queryByRole("img", { name: "Ada Lovelace" })).toBeNull();

    await view.rerender({ src: `/__joki-avatar/ada.png?tag=${uniqueId("recover")}` });
    await waitFor(() => expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeTruthy());
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    await view.rerender({ src: "" });
    await waitFor(() => expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("error"));
    expect(screen.getByText("AL")).toBeTruthy();
  });

  test("supports srcset without src", async () => {
    render(AvatarCard, {
      props: {
        src: undefined,
        srcset: `/__joki-avatar/ada.png?tag=${uniqueId("srcset")} 1x`,
      },
    });

    await waitFor(() => expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeTruthy());
    expect(document.querySelector(".avatar-fallback")).toBeNull();
  });

  test("the image is fetched with its own referrer policy and fetched once even when not cacheable", async () => {
    const tag = uniqueId("private");
    render(AvatarCard, {
      props: {
        src: `/__joki-avatar/private.png?tag=${tag}`,
        alt: "Hedy Lamarr",
        initials: "HL",
        referrerPolicy: "no-referrer",
        crossOrigin: "anonymous",
      },
    });

    await waitFor(() => expect(screen.getByRole("img", { name: "Hedy Lamarr" })).toBeTruthy());
    const requests = await readRequestLog(tag);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.referer).toBeNull();
  });

  test("a cached image does not flash the fallback when the avatar mounts again", async () => {
    const src = `/__joki-avatar/ada.png?cache=1&tag=${uniqueId("cached")}`;
    render(RemountableAvatar, { props: { src } });

    await waitFor(() => expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeTruthy());
    expect(document.querySelector(".avatar-fallback")).toBeNull();

    let fallbackFrames = 0;
    let frameCount = 0;
    let resolveFrames: (() => void) | undefined;
    const framesDone = new Promise<void>((resolve) => {
      resolveFrames = resolve;
    });
    const sample = () => {
      const fallback = document.querySelector<HTMLElement>(".avatar-fallback");
      if (fallback !== null && fallback.checkVisibility()) {
        fallbackFrames += 1;
      }
      frameCount += 1;
      if (frameCount < 10) {
        requestAnimationFrame(sample);
      } else {
        resolveFrames?.();
      }
    };
    requestAnimationFrame(sample);

    await userEvent.click(screen.getByRole("button", { name: "Remount" }));
    await waitFor(() => expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeTruthy());
    await framesDone;
    expect(fallbackFrames).toBe(0);
  });

  test("supports custom element tags via `as` on root and fallback", async () => {
    render(AvatarCard, {
      props: {
        as: "div",
        fallbackAs: "strong",
        showImage: false,
        initials: "AT",
      },
    });

    expect(document.querySelector(".avatar")?.tagName).toBe("DIV");
    expect(document.querySelector(".avatar-fallback")?.tagName).toBe("STRONG");
  });

  test.each([
    ["JokiAvatarImage", JokiAvatarImage],
    ["JokiAvatarFallback", JokiAvatarFallback],
  ] as const)("%s throws when used outside JokiAvatar", (name, Component) => {
    expect(() => render(Component)).toThrow(`<${name}> must be used inside <JokiAvatar>`);
  });

  describe("server rendering", () => {
    test("avatars hydrate without mismatches and loaded images replace their fallbacks", async () => {
      const src = `/__joki-avatar/ada.png?tag=${uniqueId("ssr-ok")}`;
      const html = await renderToHtml("./fixtures/AvatarCard.vue", { src });
      const parsed = new DOMParser().parseFromString(html, "text/html");
      const ssrRoot = parsed.querySelector(".avatar")!;
      const ssrImg = parsed.querySelector(".avatar-image")!;
      const ssrFallback = parsed.querySelector(".avatar-fallback")!;
      expect(ssrRoot.getAttribute("data-state")).toBe("idle");
      expect(ssrImg.getAttribute("data-state")).toBe("idle");
      expect(ssrImg.getAttribute("aria-hidden")).toBe("true");
      expect(ssrFallback.textContent?.trim()).toBe("AL");

      await hydrate(AvatarCard, { html, props: { src } });
      await waitFor(() => expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeTruthy());
      expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("loaded");
      expect(document.querySelector(".avatar-fallback")).toBeNull();
    });

    test("broken images hydrate without mismatches and keep their fallbacks", async () => {
      const src = `/__joki-avatar/missing.png?tag=${uniqueId("ssr-err")}`;
      const html = await renderToHtml("./fixtures/AvatarCard.vue", {
        src,
        alt: "Grace Hopper",
        initials: "GH",
      });

      await hydrate(AvatarCard, {
        html,
        props: { src, alt: "Grace Hopper", initials: "GH" },
      });
      await waitFor(() => expect(document.querySelector(".avatar")?.getAttribute("data-state")).toBe("error"));
      expect(screen.getByText("GH")).toBeTruthy();
      expect(screen.queryByRole("img", { name: "Grace Hopper" })).toBeNull();
    });

    test("delayed fallbacks are omitted from server HTML and hydrate without mismatches", async () => {
      const gate = uniqueId("ssr-delay");
      const src = `/__joki-avatar/ada.png?gate=${gate}`;
      const html = await renderToHtml("./fixtures/AvatarCard.vue", {
        src,
        alt: "Katherine Johnson",
        initials: "KJ",
        delay: 600,
      });
      const parsed = new DOMParser().parseFromString(html, "text/html");
      expect(parsed.querySelector(".avatar-fallback")).toBeNull();

      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      await hydrate(AvatarCard, {
        html,
        props: { src, alt: "Katherine Johnson", initials: "KJ", delay: 600 },
      });
      await nextTick();
      expect(document.querySelector(".avatar-fallback")).toBeNull();

      await vi.advanceTimersByTimeAsync(600);
      await nextTick();
      expect(screen.getByText("KJ")).toBeTruthy();

      await releaseGate(gate);
    });
  });
});
