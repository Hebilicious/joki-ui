<script setup lang="ts" vapor>
import { toast } from "joki-ui";

const showSuccess = (): void => {
  toast.success("Build succeeded", {
    description: "Deployed to Cloudflare Workers in 1.4s.",
  });
};

const showAction = (): void => {
  toast("Draft archived", {
    description: "Press F6 to focus the toast region.",
    action: {
      label: "Undo",
      onAction: () => {
        toast.info("Restored draft");
      },
    },
  });
};
</script>

<template>
  <div class="jk-row">
    <button type="button" class="jk-btn jk-btn-primary" @click="showSuccess">Success toast</button>
    <button type="button" class="jk-btn" @click="showAction">Toast with action</button>
  </div>
</template>
