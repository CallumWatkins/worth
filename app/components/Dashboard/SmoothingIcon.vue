<template>
  <svg
    viewBox="0 0 28 20"
    class="h-5 w-7 shrink-0 text-muted"
    aria-hidden="true"
  >
    <path
      :d="paths[method]"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ method: BalanceSmoothing["method"] }>();

const paths = {
  off: "M1.5 14 H5 L8 3 L11 16 L14 10 L18 12 L22 6 H26.5",
  median: "M1.5 14 H12 V10 H21 V6 H26.5",
  mean: "M1.5 14 C5 14 5 8 9 8 S13 12 16 12 C21 12 20 6 26.5 6"
};
</script>
