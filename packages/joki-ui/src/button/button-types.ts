export type ButtonType = "button" | "submit" | "reset";

export interface ButtonState {
  readonly disabled: boolean;
  readonly pending: boolean;
  readonly error: unknown;
}
