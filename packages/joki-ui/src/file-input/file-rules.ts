// Pure file validation, drag-type checks, formatting, and path helpers for JokiFileInput.
//
// Designed from Vercel's ui-sdk file rules (https://github.com/vercel-labs/ui,
// packages/core/src/foundation/forms/files.ts and components/file-input/file-input-api.ts,
// at commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed
// under the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).
// joki-ui's code is its own, written for Vue Vapor.

export interface FileLike {
  readonly name: string;
  readonly type: string;
  readonly size: number;
}

export type FileRejectionReason = "file-type" | "file-too-large" | "file-too-small" | "too-many-files";

export interface FileRejection<F extends FileLike = File> {
  readonly file: F;
  readonly reasons: (FileRejectionReason | (string & {}))[];
}

export interface FileRules<F extends FileLike = File> {
  readonly accept?: string | readonly string[] | undefined;
  readonly multiple?: boolean | undefined;
  readonly maxFiles?: number | undefined;
  readonly maxSize?: number | undefined;
  readonly minSize?: number | undefined;
  readonly validate?: ((file: F, batch: { readonly accepted: readonly F[] }) => string | null | undefined | void) | undefined;
}

export type DragStatus = "accept" | "reject";

export function parseAccept(accept: string | readonly string[] | undefined): string[] {
  if (!accept) return [];
  const list = typeof accept === "string" ? accept.split(",") : accept;
  return list.map((token) => token.trim().toLowerCase()).filter(Boolean);
}

const isExtension = (token: string): boolean => token.startsWith(".");
const isAny = (token: string): boolean => token === "*" || token === "*/*";
const essence = (type: string): string => (type.split(";")[0] ?? "").trim().toLowerCase();

function matchesType(type: string, token: string): boolean {
  if (isAny(token)) return true;
  if (!type) return false;
  if (token.endsWith("/*")) return type.startsWith(token.slice(0, -1));
  return type === token;
}

export function acceptsFile(file: FileLike, tokens: readonly string[]): boolean {
  if (tokens.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = essence(file.type);
  return tokens.some((token) => (isExtension(token) ? name.endsWith(token) : matchesType(type, token)));
}

// Common extension-to-MIME map so drags can preview accept/reject before names are readable.
const EXTENSION_TYPES: Readonly<Record<string, readonly string[]>> = {
  ".pdf": ["application/pdf"],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".gif": ["image/gif"],
  ".webp": ["image/webp"],
  ".svg": ["image/svg+xml"],
  ".txt": ["text/plain"],
  ".md": ["text/markdown", "text/x-markdown"],
  ".csv": ["text/csv", "application/vnd.ms-excel"],
  ".json": ["application/json"],
  ".zip": ["application/zip", "application/x-zip-compressed"],
  ".mp4": ["video/mp4"],
  ".mp3": ["audio/mpeg"],
};

export function acceptsType(type: string, tokens: readonly string[]): boolean | undefined {
  if (tokens.length === 0) return true;
  const mime = essence(type);
  if (!mime) return undefined;
  const matches = tokens.some((token) =>
    isExtension(token) ? Boolean(EXTENSION_TYPES[token]?.includes(mime)) : matchesType(mime, token),
  );
  if (matches) return true;
  return tokens.some((token) => isExtension(token) && EXTENSION_TYPES[token] === undefined) ? undefined : false;
}

function fileLimit(rules: Pick<FileRules<FileLike>, "multiple" | "maxFiles">): number {
  if (rules.multiple === false) return Math.min(1, rules.maxFiles ?? 1);
  return rules.maxFiles ?? Number.POSITIVE_INFINITY;
}

export function validateFiles<F extends FileLike>(
  files: readonly F[],
  rules: FileRules<F>,
): { readonly accepted: F[]; readonly rejected: FileRejection<F>[] } {
  const tokens = parseAccept(rules.accept);
  const limit = fileLimit(rules);
  const accepted: F[] = [];
  const rejected: FileRejection<F>[] = [];
  for (const file of files) {
    const reasons: FileRejection<F>["reasons"] = [];
    if (!acceptsFile(file, tokens)) reasons.push("file-type");
    if (rules.maxSize !== undefined && file.size > rules.maxSize) reasons.push("file-too-large");
    if (rules.minSize !== undefined && file.size < rules.minSize) reasons.push("file-too-small");
    const custom = reasons.length > 0 ? undefined : rules.validate?.(file, { accepted });
    if (custom) reasons.push(custom);
    if (reasons.length === 0 && accepted.length >= limit) reasons.push("too-many-files");
    if (reasons.length > 0) rejected.push({ file, reasons });
    else accepted.push(file);
  }
  return { accepted, rejected };
}

export function dragStatus(
  types: readonly string[],
  rules: Pick<FileRules<FileLike>, "accept" | "multiple" | "maxFiles">,
): DragStatus {
  if (types.length > fileLimit(rules)) return "reject";
  const tokens = parseAccept(rules.accept);
  return types.some((type) => acceptsType(type, tokens) === false) ? "reject" : "accept";
}

const SIZE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const;

export function formatFileSize(bytes: number, locale?: string): string {
  let value = bytes;
  let unit = 0;
  while (Math.round(value) >= 1000 && unit < SIZE_UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: SIZE_UNITS[unit],
    unitDisplay: unit > 0 ? "short" : "long",
    maximumFractionDigits: value < 10 && unit > 0 ? 1 : 0,
  }).format(value);
}

const relativePaths = new WeakMap<object, string>();

export function setRelativePath(file: object, path: string): void {
  relativePaths.set(file, path);
}

export function relativePath(file: FileLike): string {
  const recorded = relativePaths.get(file);
  if (recorded) return recorded;
  if ("webkitRelativePath" in file && typeof file.webkitRelativePath === "string" && file.webkitRelativePath) {
    return file.webkitRelativePath;
  }
  return file.name;
}

const fileKeys = new WeakMap<object, string>();
let fileKeyCounter = 0;

export function fileKey(file: object): string {
  let key = fileKeys.get(file);
  if (key === undefined) {
    key = `file-${++fileKeyCounter}`;
    fileKeys.set(file, key);
  }
  return key;
}

const pluralFiles = (count: number): string => `${count} ${count === 1 ? "file" : "files"}`;

export function describeFileChange(details: {
  readonly reason: string;
  readonly added: readonly FileLike[];
  readonly removed: readonly FileLike[];
  readonly rejected: readonly FileRejection<FileLike>[];
}): string | null {
  if (details.reason === "reset") return null;
  const parts: string[] = [];
  if (details.added.length > 0) parts.push(`${pluralFiles(details.added.length)} accepted.`);
  if (details.rejected.length > 0) parts.push(`${pluralFiles(details.rejected.length)} rejected.`);
  if (details.removed.length > 0 && details.added.length === 0) {
    parts.push(
      details.removed.length === 1
        ? `${details.removed[0]!.name} removed.`
        : `${pluralFiles(details.removed.length)} removed.`,
    );
  }
  return parts.length > 0 ? parts.join(" ") : null;
}
