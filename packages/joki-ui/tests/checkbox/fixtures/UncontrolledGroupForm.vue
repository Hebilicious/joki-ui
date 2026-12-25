<script setup lang="ts">
import JokiCheckbox from "../../../src/checkbox/JokiCheckbox.vue";
import JokiCheckboxGroup from "../../../src/checkbox/JokiCheckboxGroup.vue";
import JokiCheckboxIndicator from "../../../src/checkbox/JokiCheckboxIndicator.vue";

const props = withDefaults(defineProps<{ readonly externalForm?: boolean }>(), { externalForm: false });
</script>

<template>
  <div>
    <form id="letters-form" @submit.prevent>
      <JokiCheckboxGroup v-if="!props.externalForm" :default-value="['alpha']" name="letters" aria-label="Letters">
        <label>
          <JokiCheckbox parent>
            <JokiCheckboxIndicator>✓</JokiCheckboxIndicator>
          </JokiCheckbox>
          All letters
        </label>
        <label>
          <JokiCheckbox value="alpha">
            <JokiCheckboxIndicator>✓</JokiCheckboxIndicator>
          </JokiCheckbox>
          Alpha
        </label>
        <label>
          <JokiCheckbox value="beta">
            <JokiCheckboxIndicator>✓</JokiCheckboxIndicator>
          </JokiCheckbox>
          Beta
        </label>
      </JokiCheckboxGroup>
      <button type="reset">Reset</button>
    </form>

    <form v-if="props.externalForm" id="other-form" @submit.prevent />

    <JokiCheckboxGroup
      v-if="props.externalForm"
      form="letters-form"
      :default-value="['alpha']"
      required
      name="letters"
      aria-label="Letters"
    >
      <label>
        <JokiCheckbox value="alpha" form="other-form">
          <JokiCheckboxIndicator>✓</JokiCheckboxIndicator>
        </JokiCheckbox>
        Alpha
      </label>
      <label>
        <JokiCheckbox value="beta" form="other-form">
          <JokiCheckboxIndicator>✓</JokiCheckboxIndicator>
        </JokiCheckbox>
        Beta
      </label>
    </JokiCheckboxGroup>
  </div>
</template>
