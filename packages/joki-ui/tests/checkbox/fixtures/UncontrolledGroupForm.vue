<script setup lang="ts">
import JokiCheckbox from "../../../src/checkbox/JokiCheckbox.vue";
import JokiCheckboxGroup from "../../../src/checkbox/JokiCheckboxGroup.vue";
import JokiCheckboxIndicator from "../../../src/checkbox/JokiCheckboxIndicator.vue";
</script>

<template>
  <form @submit.prevent>
    <JokiCheckboxGroup :default-value="['alpha']" name="letters" aria-label="Letters">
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
</template>
