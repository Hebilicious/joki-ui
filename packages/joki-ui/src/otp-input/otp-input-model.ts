// Pure OTP input domain helpers: pattern matching, Unicode digit folding, paste normalization,
// slot selection geometry, native constraint-validation pattern generation, and slot projection.
//
// Adapted from Vercel's ui-sdk otp-input model (https://github.com/vercel-labs/ui,
// packages/core/src/components/otp-input/otp-input-model.ts, commit
// c4d98a8eac75150671bf9cc6b10d8ecdc30ab072), Copyright 2026 Vercel, Inc., licensed under the
// Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0).

export type OtpInputPattern = "digits" | "letters" | "alphanumeric" | RegExp;

export type OtpInputDataState = "empty" | "partial" | "complete";

export interface OtpInputSlotData {
  readonly char: string | null;
  readonly active: boolean;
  readonly hasFakeCaret: boolean;
}

export interface OtpSelection {
  readonly start: number;
  readonly end: number;
}

export interface DirectedOtpSelection extends OtpSelection {
  readonly direction: "forward" | "backward";
}

const PRESETS: Readonly<Record<Exclude<OtpInputPattern, RegExp>, RegExp>> = {
  digits: /^[0-9]$/,
  letters: /^[A-Za-z]$/,
  alphanumeric: /^[A-Za-z0-9]$/,
};

const anchoredPatterns = new WeakMap<RegExp, RegExp>();
const DECIMAL_DIGIT = /\p{Nd}/u;
const DECIMAL_DIGITS = /\p{Nd}/gu;
const PASTE_SEPARATORS = /[\s\u00A0\-\u2010-\u2015]/g;

export function finiteLength(length: number | undefined): number {
  return length !== undefined && Number.isInteger(length) && length > 0 ? length : 6;
}

function characterPattern(pattern: OtpInputPattern): RegExp {
  if (typeof pattern === "string") return PRESETS[pattern];
  let cached = anchoredPatterns.get(pattern);
  if (cached === undefined) {
    cached = new RegExp(`^(?:${pattern.source})$`, pattern.flags.replace(/[gy]/g, ""));
    anchoredPatterns.set(pattern, cached);
  }
  return cached;
}

export function fitsPattern(text: string, pattern: OtpInputPattern): boolean {
  const regexp = characterPattern(pattern);
  return Array.from(text).every((char) => regexp.test(char));
}

export function isValidCode(value: string, pattern: OtpInputPattern, length: number): boolean {
  return value.length <= length && fitsPattern(value, pattern);
}

export function cleanCode(value: string, pattern: OtpInputPattern, length: number): string {
  return Array.from(value)
    .filter((char) => fitsPattern(char, pattern))
    .join("")
    .slice(0, length);
}

export function inputModeFor(pattern: OtpInputPattern): "numeric" | "text" {
  return pattern === "digits" ? "numeric" : "text";
}

export function patternAttribute(
  pattern: OtpInputPattern,
  length: number,
  tooShort: boolean,
): string | undefined {
  const count = tooShort ? "*" : `{${length}}`;
  if (pattern === "digits") return `[0-9]${count}`;
  if (pattern === "letters") return `[A-Za-z]${count}`;
  if (pattern === "alphanumeric") return `[A-Za-z0-9]${count}`;
  return tooShort ? undefined : `.{${length}}`;
}

function plainDigits(text: string): string {
  return text.replace(DECIMAL_DIGITS, (digit) => {
    const code = digit.codePointAt(0);
    if (code === undefined) return digit;
    let start = code;
    while (start > 0 && DECIMAL_DIGIT.test(String.fromCodePoint(start - 1))) {
      start -= 1;
    }
    return String((code - start) % 10);
  });
}

export function pastedCode(text: string, pattern: OtpInputPattern): string | null {
  const code = text.normalize("NFKC").replace(PASTE_SEPARATORS, "");
  if (code === "") return null;
  if (fitsPattern(code, pattern)) return code;
  const plain = plainDigits(code);
  return fitsPattern(plain, pattern) ? plain : null;
}

export function insertCode(
  value: string,
  selection: OtpSelection,
  text: string,
  length: number,
): string {
  if (text.length >= length) return text.slice(0, length);
  return (value.slice(0, selection.start) + text + value.slice(selection.end)).slice(0, length);
}

export function slotSelection(
  selection: OtpSelection,
  previous: OtpSelection | null,
  valueLength: number,
  maxLength: number,
): DirectedOtpSelection | null {
  const caret = selection.start;
  if (selection.start !== selection.end || valueLength === 0) return null;
  if (caret === valueLength && valueLength < maxLength) return null;
  if (caret >= maxLength) {
    return { start: maxLength - 1, end: maxLength, direction: "backward" };
  }
  if (caret === 0) {
    return { start: 0, end: 1, direction: "forward" };
  }
  const backward = previous !== null && caret < previous.end;
  const wasInserting =
    previous !== null && previous.start === previous.end && previous.start < maxLength;
  const index = backward && !wasInserting ? caret - 1 : caret;
  return {
    start: index,
    end: index + 1,
    direction: backward ? "backward" : "forward",
  };
}

export function focusSelection(valueLength: number, maxLength: number): OtpSelection {
  return valueLength >= maxLength
    ? { start: maxLength - 1, end: maxLength }
    : { start: valueLength, end: valueLength };
}

export function pressSelection(
  index: number,
  valueLength: number,
  maxLength: number,
): OtpSelection {
  if (index >= valueLength) return focusSelection(valueLength, maxLength);
  return { start: index, end: index + 1 };
}

export function keySelection(
  key: string,
  selection: OtpSelection,
  valueLength: number,
  maxLength: number,
  rtl = false,
): OtpSelection | null {
  const forward = rtl ? "ArrowLeft" : "ArrowRight";
  const backward = rtl ? "ArrowRight" : "ArrowLeft";
  const end = focusSelection(valueLength, maxLength);
  if (key === "Home") return valueLength > 0 ? { start: 0, end: 1 } : end;
  if (key === "End") return end;
  if (key === backward) {
    const step =
      selection.start === selection.end || selection.end - selection.start === 1 ? 1 : 0;
    const index = Math.max(0, selection.start - step);
    return valueLength > 0 ? { start: index, end: index + 1 } : end;
  }
  if (key === forward) {
    const index =
      selection.start === selection.end ? selection.start : selection.start + 1;
    return index < valueLength ? { start: index, end: index + 1 } : end;
  }
  return null;
}

export function slotsOf(
  value: string,
  maxLength: number,
  selection: OtpSelection | null,
): readonly OtpInputSlotData[] {
  const slots: OtpInputSlotData[] = [];
  for (let index = 0; index < maxLength; index += 1) {
    const char = value[index] ?? null;
    const active =
      selection !== null &&
      (selection.start === selection.end
        ? index === selection.start
        : index >= selection.start && index < selection.end);
    slots.push({ char, active, hasFakeCaret: active && char === null });
  }
  return slots;
}

export function maskChar(mask: boolean | string): string | null {
  if (mask === true) return "•";
  return typeof mask === "string" && mask.length > 0 ? mask : null;
}

export function rootDataState(value: string, length: number): OtpInputDataState {
  if (value.length === 0) return "empty";
  return value.length >= length ? "complete" : "partial";
}
