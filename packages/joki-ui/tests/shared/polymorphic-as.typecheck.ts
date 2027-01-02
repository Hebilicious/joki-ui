import type { Component } from "vue";
import type {
  JokiButton,
  JokiCalendarMonthSelect,
  JokiCalendarYearSelect,
  JokiDialogTrigger,
  JokiSelectOption,
  JokiToolbarInput,
  JokiTriggerMenuInput,
  PolymorphicAs,
} from "../../src/index.js";

type AsProp<C extends abstract new (...args: any) => { $props: { as?: unknown } }> = InstanceType<C>["$props"]["as"];
type AssertTrue<T extends true> = T;
type IsExact<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type IsAssignable<From, To> = [From] extends [To] ? true : false;

export type PolymorphicAsTypeAssertions = [
  AssertTrue<IsExact<AsProp<typeof JokiCalendarMonthSelect>, "select" | undefined>>,
  AssertTrue<IsExact<IsAssignable<"div", AsProp<typeof JokiCalendarMonthSelect>>, false>>,
  AssertTrue<IsExact<AsProp<typeof JokiCalendarYearSelect>, "select" | undefined>>,
  AssertTrue<IsExact<IsAssignable<"div", AsProp<typeof JokiCalendarYearSelect>>, false>>,
  AssertTrue<IsExact<AsProp<typeof JokiToolbarInput>, "input" | "textarea" | undefined>>,
  AssertTrue<IsExact<IsAssignable<"div", AsProp<typeof JokiToolbarInput>>, false>>,
  AssertTrue<IsExact<AsProp<typeof JokiTriggerMenuInput>, "textarea" | "input" | undefined>>,
  AssertTrue<IsAssignable<Component, AsProp<typeof JokiButton>>>,
  AssertTrue<IsAssignable<Component, AsProp<typeof JokiDialogTrigger>>>,
  AssertTrue<IsAssignable<PolymorphicAs, AsProp<typeof JokiSelectOption>>>,
];
