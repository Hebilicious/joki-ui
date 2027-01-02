<script setup lang="ts">
import { createToaster, JokiToastRegion, toast } from "../../../src/index.ts";

const props = withDefaults(
  defineProps<{
    readonly message?: string;
    readonly perRequest?: boolean;
  }>(),
  { message: "", perRequest: false },
);

const regionToaster = props.perRequest ? createToaster({ duration: Infinity }) : toast;
let factoryInvoked = false;

if (props.message) {
  regionToaster(props.message, { duration: Infinity });
  if (!props.perRequest) {
    toast.promise(
      () => {
        factoryInvoked = true;
        throw new Error("should not invoke on server");
      },
      { loading: "SSR loading", error: "SSR error" },
    );
    toast.promise(Promise.reject(new Error("ssr rejected")), {
      loading: "SSR direct loading",
      error: "SSR direct error",
    });
    const stop = toast.subscribe(() => {});
    stop();
  }
}
</script>

<template>
  <div>
    <JokiToastRegion class="ssr-toast-region" :toaster="regionToaster" />
    <span data-testid="ssr-toasts">{{ regionToaster.toasts().map((item) => item.title).join(",") }}</span>
    <span data-testid="ssr-factory-invoked">{{ factoryInvoked }}</span>
  </div>
</template>
