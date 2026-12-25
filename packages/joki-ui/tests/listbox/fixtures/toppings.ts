export interface ToppingItem {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly group?: string;
}

export const DEFAULT_TOPPINGS: readonly ToppingItem[] = [
  { value: "basil", label: "Basil", group: "Herbs" },
  { value: "cheese", label: "Cheese", group: "Herbs" },
  { value: "garlic", label: "Garlic", group: "Herbs" },
  { value: "mushroom", label: "Mushroom", group: "Vegetables" },
  { value: "olive", label: "Olive", disabled: true, group: "Vegetables" },
  { value: "onion", label: "Onion", group: "Vegetables" },
  { value: "pepper", label: "Pepper", group: "Vegetables" },
  { value: "tomato", label: "Tomato", group: "Vegetables" },
];
