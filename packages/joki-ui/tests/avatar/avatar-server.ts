import type { Plugin } from "vite-plus";

const AVATAR_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGMwTpsJRAwQCgAf7gTJ/qZDUgAAAABJRU5ErkJggg==";
const AVATAR_PNG = Buffer.from(AVATAR_PNG_BASE64, "base64");

interface RecordedRequest {
  readonly path: string;
  readonly referer: string | null;
}

export function avatarTestServer(): Plugin {
  const gates = new Map<string, Set<() => void>>();
  const released = new Set<string>();
  const logs = new Map<string, RecordedRequest[]>();

  function waitForGate(id: string): Promise<void> {
    if (released.has(id)) return Promise.resolve();
    return new Promise((resolve) => {
      let waiters = gates.get(id);
      if (waiters === undefined) {
        waiters = new Set();
        gates.set(id, waiters);
      }
      waiters.add(resolve);
    });
  }

  function releaseGate(id: string): void {
    released.add(id);
    const waiters = gates.get(id);
    if (waiters === undefined) return;
    gates.delete(id);
    for (const resolve of waiters) resolve();
  }

  return {
    name: "joki-avatar-test-server",
    configureServer(server) {
      server.middlewares.use("/__joki-avatar", (req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        const pathname = url.pathname;

        if (pathname === "/release") {
          const gate = url.searchParams.get("gate");
          if (gate) releaseGate(gate);
          res.statusCode = 200;
          res.setHeader("content-type", "text/plain");
          res.setHeader("cache-control", "no-store");
          res.end("ok");
          return;
        }

        if (pathname === "/log") {
          const tag = url.searchParams.get("tag") ?? "";
          res.statusCode = 200;
          res.setHeader("content-type", "application/json");
          res.setHeader("cache-control", "no-store");
          res.end(JSON.stringify({ requests: logs.get(tag) ?? [] }));
          return;
        }

        if (!pathname.endsWith(".png")) {
          next();
          return;
        }

        const tag = url.searchParams.get("tag");
        if (tag) {
          const entries = logs.get(tag) ?? [];
          entries.push({
            path: pathname,
            referer: typeof req.headers.referer === "string" ? req.headers.referer : null,
          });
          logs.set(tag, entries);
        }

        const gate = url.searchParams.get("gate");
        const cacheable = url.searchParams.get("cache") === "1";
        const isMissing = pathname.endsWith("/missing.png");

        const respond = () => {
          if (res.writableEnded) return;
          if (isMissing) {
            res.statusCode = 404;
            res.setHeader("cache-control", "no-store");
            res.end("Not found");
            return;
          }
          res.statusCode = 200;
          res.setHeader("content-type", "image/png");
          res.setHeader("cache-control", cacheable ? "public, max-age=3600" : "no-store");
          res.setHeader("access-control-allow-origin", "*");
          res.end(AVATAR_PNG);
        };

        if (gate) {
          void waitForGate(gate).then(respond);
        } else {
          respond();
        }
      });
    },
  };
}
