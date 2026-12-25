// Pure page-range and clamping helpers for JokiPagination.
//
// Designed from Vercel's ui-sdk pagination-range (https://github.com/vercel-labs/ui,
// packages/core/src/components/pagination/pagination-range.ts, commit c4d98a8eac75150671bf9cc6b10d8ecdc30ab072),
// Copyright 2026 Vercel, Inc., licensed under the Apache License, Version 2.0
// (https://www.apache.org/licenses/LICENSE-2.0).

export type PaginationRangeItem = number | "ellipsis-start" | "ellipsis-end";

export interface PaginationRangeOptions {
  readonly page: number;
  readonly pageCount: number;
  readonly siblingCount?: number | undefined;
  readonly boundaryCount?: number | undefined;
}

function normalizeCount(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}

function span(start: number, end: number): number[] {
  if (end < start) return [];
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export function clampPage(page: number, pageCount: number): number {
  const max = Number.isFinite(pageCount) ? Math.max(1, Math.floor(pageCount)) : 1;
  if (!Number.isFinite(page)) return 1;
  return Math.min(Math.max(Math.round(page), 1), max);
}

export function pageCountOf(total: number, pageSize: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(pageSize) || pageSize <= 0) return 1;
  return Math.max(1, Math.ceil(total / pageSize));
}

export function paginationRange({
  page,
  pageCount,
  siblingCount,
  boundaryCount,
}: PaginationRangeOptions): PaginationRangeItem[] {
  const total = normalizeCount(pageCount, 0);
  const around = normalizeCount(siblingCount, 1);
  const ends = normalizeCount(boundaryCount, 1);
  if (total === 0) return [];

  const current = clampPage(page, total);
  const slots = 2 * ends + 2 * around + 3;
  if (total <= slots) {
    return span(1, total);
  }

  const start = Math.min(Math.max(current - around, ends + 2), total - ends - 1 - 2 * around);
  const end = start + 2 * around;
  return [
    ...span(1, ends),
    start > ends + 2 ? "ellipsis-start" : ends + 1,
    ...span(start, end),
    end < total - ends - 1 ? "ellipsis-end" : total - ends,
    ...span(total - ends + 1, total),
  ];
}
