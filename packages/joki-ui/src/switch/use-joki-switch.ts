import type { ShallowRef } from "vue";
import { useToggleControl } from "../shared/toggle-control.js";

export interface JokiSwitchOptions {
  readonly modelValue: () => boolean | undefined;
  readonly defaultChecked: () => boolean | undefined;
  readonly onUpdate: (value: boolean) => void;
  readonly disabled: () => boolean;
  readonly readonly: () => boolean;
  readonly required: () => boolean;
  readonly name: () => string | undefined;
  readonly value: () => string;
  readonly form: () => string | undefined;
  readonly as: () => string;
  readonly control: Readonly<ShallowRef<HTMLElement | null>>;
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>;
}

export function useJokiSwitch(options: JokiSwitchOptions) {
  const toggle = useToggleControl<boolean>({
    role: "switch",
    ...options,
  });

  return {
    ...toggle,
    thumb: toggle.dataAttrs,
  };
}
