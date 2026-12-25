<script setup lang="ts">
import { shallowRef } from "vue";
import JokiField from "../../../src/field/JokiField.vue";
import JokiFieldControl from "../../../src/field/JokiFieldControl.vue";
import JokiFieldDescription from "../../../src/field/JokiFieldDescription.vue";
import JokiFieldError from "../../../src/field/JokiFieldError.vue";
import JokiFieldLabel from "../../../src/field/JokiFieldLabel.vue";

const props = withDefaults(
  defineProps<{
    readonly showLate?: boolean;
    readonly outsideMatch?: boolean;
    readonly showOutsideChild?: boolean;
    readonly nativeInvalid?: boolean | undefined;
  }>(),
  { showLate: false, outsideMatch: false, showOutsideChild: false, nativeInvalid: undefined },
);

const late = shallowRef(props.showLate);
const bio = shallowRef("");
</script>

<template>
  <div>
    <!-- Plain native input directly inside JokiField -->
    <form data-testid="native-form" @submit.prevent>
      <JokiField name="displayName" :invalid="props.nativeInvalid">
        <JokiFieldLabel>Display name</JokiFieldLabel>
        <input type="text" required aria-describedby="extra-hint" />
        <span id="extra-hint">Extra hint.</span>
        <JokiFieldDescription>Shown on your profile.</JokiFieldDescription>
        <JokiFieldError data-testid="native-error">Display name is required.</JokiFieldError>
      </JokiField>

      <!-- Native textarea via JokiFieldControl as="textarea" -->
      <JokiField name="bio">
        <JokiFieldLabel as="span">Bio</JokiFieldLabel>
        <JokiFieldControl
          as="textarea"
          required
          :value="bio"
          @input="bio = ($event.target as HTMLTextAreaElement).value"
        />
        <JokiFieldDescription>Tell us about yourself.</JokiFieldDescription>
        <JokiFieldError data-testid="bio-error">Bio is required.</JokiFieldError>
      </JokiField>

      <button type="submit">Save native</button>
    </form>

    <!-- Label wrapping a JokiField with checkbox -->
    <JokiFieldLabel data-testid="wrapping-label">
      <span>Accept terms</span>
      <JokiField>
        <JokiFieldControl type="checkbox" name="terms" />
        <JokiFieldDescription>Required to create an account.</JokiFieldDescription>
      </JokiField>
    </JokiFieldLabel>

    <!-- Label wrapping a control that renders after mount -->
    <JokiFieldLabel data-testid="late-label">
      <span>Late input</span>
      <input v-if="late" type="text" data-testid="late-input" />
    </JokiFieldLabel>
    <button type="button" @click="late = true">Show late</button>

    <!-- Error outside a field -->
    <JokiFieldError :match="props.outsideMatch" class="always-block" data-testid="outside-error">
      <span v-if="props.showOutsideChild">Outside message</span>
    </JokiFieldError>
  </div>
</template>

<style scoped>
.always-block {
  display: block;
}
</style>
