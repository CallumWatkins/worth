<template>
  <UPageHeader
    class="max-w-3xl"
    :title="title"
    :description="description"
    :ui="{
      root: 'pb-0 border-none',
      description: 'mt-1',
      wrapper: 'sm:flex-row sm:items-center sm:justify-between',
      links: 'gap-3'
    }"
  >
    <template #links>
      <span role="status" class="text-sm">
        <Transition name="save-status-fade">
          <span v-if="result" :class="result.status === 'saved' ? 'text-success' : 'text-error'">
            <template v-if="result.status === 'saved'">Changes saved</template>
            <template v-else-if="result.status === 'failed'">Save failed</template>
            <template v-else>{{ result.count > 1 ? 'Errors below' : 'Error below' }}</template>
          </span>
        </Transition>
      </span>
      <UButton type="submit" :form="formId" color="primary" :disabled="disabled">
        Save changes
      </UButton>
    </template>
  </UPageHeader>
</template>

<script setup lang="ts">
import type { SettingsSaveResult } from "~/composables/forms/useSettingsFormFeedback";

defineProps<{
  title: string
  description: string
  formId: string
  result: SettingsSaveResult | null
  disabled?: boolean
}>();
</script>
