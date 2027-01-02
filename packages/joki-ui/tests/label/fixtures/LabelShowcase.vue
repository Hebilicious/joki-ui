<script setup lang="ts">
import { shallowRef } from "vue";
import {
  JokiCheckbox,
  JokiCheckboxGroup,
  JokiLabel,
  JokiNumberInput,
  JokiNumberInputDecrement,
  JokiNumberInputIncrement,
  JokiNumberInputControl,
  JokiRadio,
  JokiRadioGroup,
  JokiSelect,
  JokiSelectContent,
  JokiSelectList,
  JokiSelectOption,
  JokiSelectTrigger,
  JokiSlider,
  JokiSliderControl,
  JokiSliderRange,
  JokiSliderThumb,
  JokiSliderTrack,
  JokiSwitch,
} from "../../../src/index.js";

const props = withDefaults(
  defineProps<{
    readonly showSecondLabel?: boolean;
    readonly showDynamicLabel?: boolean;
    readonly dynamicFor?: string;
    readonly deliveryHasAriaLabel?: boolean;
  }>(),
  {
    showSecondLabel: false,
    showDynamicLabel: true,
    dynamicFor: "dynamic-a",
    deliveryHasAriaLabel: true,
  },
);

const emit = defineEmits<{
  labelClick: [];
  linkClick: [];
}>();

const showQuantity = shallowRef(false);
const customChecked = shallowRef(false);
const ship = shallowRef<string | null>("calpheon");
const ships = [
  { value: "calpheon", label: "Calpheon" },
  { value: "mediah", label: "Mediah" },
];
</script>

<template>
  <div>
    <JokiLabel for="email" class="email-label" @click="emit('labelClick')">Email</JokiLabel>
    <input id="email" type="email" />

    <JokiLabel>
      <span>Display name</span>
      <input type="text" data-testid="wrapped-native-input" value="Ada" />
    </JokiLabel>

    <JokiLabel for="plan">Plan</JokiLabel>
    <JokiRadioGroup id="plan" default-value="pro">
      <JokiRadio value="free">Free</JokiRadio>
      <JokiRadio value="pro">Pro</JokiRadio>
    </JokiRadioGroup>

    <JokiLabel for="volume">Volume</JokiLabel>
    <JokiSlider id="volume" :default-value="40">
      <JokiSliderControl>
        <JokiSliderTrack>
          <JokiSliderRange />
          <JokiSliderThumb />
        </JokiSliderTrack>
      </JokiSliderControl>
    </JokiSlider>

    <JokiLabel for="price">Price range</JokiLabel>
    <JokiSlider id="price" :default-value="[20, 80]">
      <JokiSliderControl>
        <JokiSliderTrack>
          <JokiSliderRange />
          <JokiSliderThumb :index="0" aria-label="Minimum price" />
          <JokiSliderThumb :index="1" aria-label="Maximum price" />
        </JokiSliderTrack>
      </JokiSliderControl>
    </JokiSlider>

    <JokiLabel>
      <JokiCheckbox />
      Accept terms
    </JokiLabel>

    <JokiLabel for="newsletter">Newsletter</JokiLabel>
    <JokiCheckbox id="newsletter" as="span" />

    <JokiLabel for="toppings">Toppings</JokiLabel>
    <JokiCheckboxGroup id="toppings">
      <JokiCheckbox value="anchovies" disabled>Anchovies</JokiCheckbox>
      <JokiCheckbox value="cheese">Cheese</JokiCheckbox>
      <JokiCheckbox value="olives">Olives</JokiCheckbox>
    </JokiCheckboxGroup>

    <JokiLabel for="wifi">Wi-Fi</JokiLabel>
    <JokiSwitch id="wifi" />

    <JokiLabel for="bluetooth">Bluetooth</JokiLabel>
    <JokiSwitch id="bluetooth" as="span" />

    <JokiLabel for="locked-switch">Locked switch</JokiLabel>
    <JokiSwitch id="locked-switch" as="span" disabled />

    <JokiLabel for="ship">Ship</JokiLabel>
    <div id="ship">
      <JokiSelect v-model="ship" :items="ships">
        <JokiSelectTrigger>{{ ships.find((s) => s.value === ship)?.label }}</JokiSelectTrigger>
        <JokiSelectContent>
          <JokiSelectList aria-label="Ship">
            <JokiSelectOption v-for="(item, index) in ships" :key="item.value" :index="index">
              {{ item.label }}
            </JokiSelectOption>
          </JokiSelectList>
        </JokiSelectContent>
      </JokiSelect>
    </div>

    <JokiLabel for="delivery">Delivery</JokiLabel>
    <JokiRadioGroup id="delivery" :aria-label="props.deliveryHasAriaLabel ? 'Delivery speed' : undefined">
      <JokiRadio value="standard">Standard</JokiRadio>
      <JokiRadio value="express">Express</JokiRadio>
    </JokiRadioGroup>

    <span id="explicit-heading">Explicit heading</span>
    <JokiLabel for="explicit-group">Ignored label</JokiLabel>
    <JokiRadioGroup id="explicit-group" aria-labelledby="explicit-heading">
      <JokiRadio value="one">One</JokiRadio>
    </JokiRadioGroup>

    <JokiLabel for="quantity">Quantity</JokiLabel>
    <button type="button" @click="showQuantity = true">Show quantity</button>
    <JokiNumberInput v-if="showQuantity" id="quantity" :default-value="1">
      <JokiNumberInputDecrement>-</JokiNumberInputDecrement>
      <JokiNumberInputControl />
      <JokiNumberInputIncrement>+</JokiNumberInputIncrement>
    </JokiNumberInput>

    <JokiLabel for="multi-target">Primary</JokiLabel>
    <JokiRadioGroup id="multi-target" default-value="a">
      <JokiRadio value="a">A</JokiRadio>
    </JokiRadioGroup>
    <JokiLabel v-if="props.showSecondLabel" for="multi-target">(required)</JokiLabel>

    <JokiLabel v-if="props.showDynamicLabel" :for="props.dynamicFor">Dynamic label</JokiLabel>
    <JokiRadioGroup id="dynamic-a" default-value="a">
      <JokiRadio value="a">Alpha</JokiRadio>
    </JokiRadioGroup>
    <JokiRadioGroup id="dynamic-b" default-value="b">
      <JokiRadio value="b">Beta</JokiRadio>
    </JokiRadioGroup>

    <JokiLabel for="privacy">
      Privacy
      <a href="#policy" @click.prevent="emit('linkClick')">Read policy</a>
    </JokiLabel>
    <JokiSwitch id="privacy" as="span" />

    <JokiLabel as="span" for="custom-span-target">Span label</JokiLabel>
    <JokiSwitch id="custom-span-target" as="span" />

    <JokiLabel>
      <span
        role="checkbox"
        tabindex="0"
        style="display: inline-block; width: 16px; height: 16px"
        :aria-checked="customChecked ? 'true' : 'false'"
        @click="customChecked = !customChecked"
      />
      Custom wrapped
    </JokiLabel>

    <JokiLabel id="custom-label-id" for="custom-id-target">Custom id label</JokiLabel>
    <JokiRadioGroup id="custom-id-target" default-value="x">
      <JokiRadio value="x">X</JokiRadio>
    </JokiRadioGroup>

    <JokiLabel for="prevented-target" @click.prevent>Prevented label</JokiLabel>
    <JokiSwitch id="prevented-target" as="span" />
  </div>
</template>
