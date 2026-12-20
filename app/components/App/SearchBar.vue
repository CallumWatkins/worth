<template>
  <UInputMenu
    ref="searchInputMenu"
    v-model:search-term="searchTerm"
    v-model:open="menuOpen"
    :model-value="selectedItem"
    :model-modifiers="{ nullable: true }"
    :items="searchQuery.data"
    label-key="name"
    leading-icon="i-lucide-search"
    :trailing-icon="false"
    open-on-focus
    ignore-filter
    placeholder="Search"
    :ui="{
      content: 'min-w-fit',
      item: 'gap-2.5 items-center'
    }"
    :content="endPopupContent"
    @keydown.esc="!$event.isComposing && searchInputMenu?.inputRef?.blur()"
    @update:model-value="onSelect"
  >
    <template #item-leading="{ item }">
      <UIcon
        :name="item.kind === 'account' ? 'i-lucide-wallet' : item.kind === 'label' ? 'i-lucide-tag' : 'i-lucide-building-2'"
        class="size-5 text-muted"
      />
    </template>

    <template #item-label="{ item }">
      <div class="flex flex-col">
        <span>{{ item.name }}</span>
        <span
          v-if="item.kind === 'account'"
          class="text-xs text-muted"
        >
          {{ item.institution_name }}
        </span>
        <span v-if="item.kind === 'label' && item.account_count > 0" class="text-xs text-muted">
          {{ item.account_count }} {{ item.account_count === 1 ? 'account' : 'accounts' }}
        </span>
      </div>
    </template>

    <template #item-trailing="{ item }">
      <UBadge
        v-if="item.kind === 'account'"
        variant="subtle"
        color="neutral"
        size="sm"
        :class="ACCOUNT_TYPE_META[item.account_type].badgeClass"
      >
        {{ ACCOUNT_TYPE_META[item.account_type].label }}
      </UBadge>
    </template>

    <template #empty>
      <span v-if="searchQuery.isError">Could not load search results</span>
      <span v-else-if="searchQuery.isSuccess">No results</span>
    </template>
  </UInputMenu>
</template>

<script lang="ts" setup>
import type { ComponentExposed } from "vue-component-type-helpers";
import type { UInputMenu } from "#components";
import type { SearchResultDto } from "~/generated/bindings";
import { keepPreviousData, useQuery } from "@tanstack/vue-query";
import { watchDebounced } from "@vueuse/core";

const endPopupContent = useAppPopupContent({ align: "end" });

const api = useApi();
const { captureAnalyticsEvent } = useAnalytics();

const selectedItem = ref<SearchResultDto | null>(null);
const searchInputMenu = useTemplateRef<ComponentExposed<typeof UInputMenu>>("searchInputMenu");
const route = useRoute();
const rawMenuOpen = ref(false);
const searchTerm = ref("");
let hasCapturedCurrentSearchAnalytics = false;
const trimmedSearchTerm = computed(() => searchTerm.value.trim());
const hasSearchTerm = computed(() => trimmedSearchTerm.value.length > 0);
const menuOpen = computed({
  get: () => rawMenuOpen.value && hasSearchTerm.value,
  set: (value: boolean) => {
    rawMenuOpen.value = value && hasSearchTerm.value;
  }
});

watch(hasSearchTerm, (hasValue) => {
  rawMenuOpen.value = hasValue;
});

watch(trimmedSearchTerm, () => {
  hasCapturedCurrentSearchAnalytics = false;
});

watch(() => route.fullPath, () => {
  selectedItem.value = null;
  searchTerm.value = "";
  rawMenuOpen.value = false;
});

watchDebounced(trimmedSearchTerm, captureSearchAnalytics, { debounce: 750 });

const searchQuery = proxyRefs(useQuery({
  queryKey: computed(() => queryKeys.search.get(trimmedSearchTerm.value)),
  enabled: hasSearchTerm,
  queryFn: async () => api.search(trimmedSearchTerm.value),
  // Prevent "no results" flash while typing by keeping previous data until the new query completes
  placeholderData: keepPreviousData
}));

useContextualKeyboardShortcuts([
  {
    label: "Search",
    combos: [["/"]],
    order: 20,
    handler: () => {
      searchInputMenu.value?.inputRef?.focus();
    }
  }
]);

async function onSelect(item: SearchResultDto | null) {
  if (!item) return;
  captureSearchAnalytics();

  const resultIndex = searchQuery.data?.findIndex((result) => result.kind === item.kind && result.id === item.id) ?? -1;

  captureAnalyticsEvent("search:result_click", {
    search_term_length: trimmedSearchTerm.value.length,
    result_count: searchQuery.data?.length ?? 0,
    result_index: resultIndex,
    result_kind: item.kind
  });

  selectedItem.value = null;
  searchTerm.value = "";
  menuOpen.value = false;

  if (item.kind === "account") {
    await navigateTo({ name: "accounts-id", params: { id: item.id } });
  } else if (item.kind === "institution") {
    await navigateTo({ name: "institutions-id", params: { id: item.id } });
  } else if (item.kind === "label") {
    await navigateTo({ name: "accounts", query: { label: item.id } });
  } else {
    assertNever(item);
  }
}

function captureSearchAnalytics(searchTerm = trimmedSearchTerm.value) {
  if (!searchTerm || hasCapturedCurrentSearchAnalytics) return;
  hasCapturedCurrentSearchAnalytics = true;

  const properties = {
    search_term_length: searchTerm.length,
    ...(searchTerm === trimmedSearchTerm.value && !searchQuery.isFetching && searchQuery.data != null
      ? { result_count: searchQuery.data.length }
      : {})
  };

  if (searchTerm === trimmedSearchTerm.value && searchQuery.isError) {
    captureAnalyticsEvent("search:results_generate_fail", {
      ...properties,
      ...getAnalyticsErrorProperties(searchQuery.error)
    });
    return;
  }

  captureAnalyticsEvent("search:results_generate", properties);
}
</script>
