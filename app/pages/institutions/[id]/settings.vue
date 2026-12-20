<template>
  <UContainer>
    <div v-if="institutionQuery.isSuccess" class="pt-6">
      <UBreadcrumb :items="breadcrumbItems" />
    </div>

    <UPageHeader
      v-if="institutionQuery.isSuccess"
      title="Institution settings"
      :description="institutionQuery.data.name"
      :ui="{
        root: 'pb-0 border-none',
        description: 'mt-1'
      }"
    />

    <UPageBody class="space-y-6">
      <template v-if="institutionQuery.isSuccess">
        <UPageCard title="General" description="Update institution details">
          <UForm
            ref="form"
            :schema="institutionFormSchema"
            :state="state"
            :validate-on="['blur']"
            :validate-on-input-delay="0"
            class="space-y-4"
            @submit="onSubmit"
            @submit.capture="discardEmptyIdentifiers"
          >
            <UAlert
              v-if="submitError"
              color="error"
              variant="subtle"
              orientation="horizontal"
              :title="submitError"
              :actions="hasErrorDetailsSurvey ? [getErrorDetailsSurveyAction()] : []"
            />

            <UFormField label="Institution name" name="name">
              <UInput
                v-model="state.name"
                class="w-full"
              />
            </UFormField>

            <UFormField id="institution-details" name="identifiers" class="scroll-mt-6">
              <IdentifiersEditor
                :key="institutionQuery.data.id"
                v-model="state.identifiers"
                title="Institution details"
                :suggestions="INSTITUTION_IDENTIFIER_SUGGESTIONS"
                placeholder="e.g. customer number"
                :expanded="!!state.identifiers?.length || route.hash === '#institution-details'"
                @remove="form?.clear(/^identifiers(\.|$)/)"
                @reorder="form?.clear(/^identifiers(\.|$)/)"
              />
            </UFormField>

            <div class="flex items-center justify-end gap-3">
              <Transition name="save-status-fade">
                <span v-if="didSave && !form?.dirty" class="text-sm text-success">
                  Changes saved
                </span>
              </Transition>
              <UButton
                type="submit"
                color="primary"
                :disabled="form?.loading"
              >
                Save changes
              </UButton>
            </div>
          </UForm>
        </UPageCard>

        <UPageCard
          title="Actions"
        >
          <div class="flex flex-wrap gap-2">
            <UButton
              color="error"
              variant="subtle"
              icon="i-lucide-trash-2"
              @click="deleteOpen = true"
            >
              Delete institution
            </UButton>
          </div>
        </UPageCard>

        <InstitutionsDeleteDialog
          v-model:open="deleteOpen"
          :institution-id="institutionId"
          :redirect-to="{ name: 'institutions' }"
          redirect-replace
          analytics-category="institution_settings"
          @deleted="institutionDeleted = true"
        />
      </template>
    </UPageBody>
  </UContainer>
</template>

<script lang="ts" setup>
import type { BreadcrumbItem, FormSubmitEvent } from "@nuxt/ui";
import type { ComponentExposed } from "vue-component-type-helpers";
import { useQuery } from "@tanstack/vue-query";
import { UForm } from "#components";

const route = useRoute("institutions-id-settings");
const api = useApi();
const { updateInstitution } = useInstitutionMutations();
const { hasErrorDetailsSurvey, getErrorDetailsSurveyAction } = useErrorDetailsSurvey();
const { captureAnalyticsEvent } = useAnalytics();
const form = useTemplateRef<ComponentExposed<typeof UForm<typeof institutionFormSchema>>>("form");
const setBackendValidationErrors = useBackendValidationErrors(form);

const institutionId = useRouteParamInt(route, "id");

const institutionQueryKey = computed(() => queryKeys.institutions.get(institutionId.value!));
const institutionQuery = proxyRefs(useQuery({
  queryKey: institutionQueryKey,
  enabled: computed(() => institutionId.value !== null),
  queryFn: async () => api.institutionsGet(institutionId.value!)
}));

useResourcePageError({
  resourceName: "Institution",
  resourceId: institutionId,
  resourceQueryKey: institutionQueryKey,
  resourceIsError: computed(() => institutionQuery.isError),
  resourceError: computed(() => institutionQuery.error),
  fallbackErrorMessage: "Could not load institution"
});

const submitError = ref<string | null>(null);
const didSave = ref(false);
const hasHydrated = ref(false);
const deleteOpen = ref(false);
const institutionDeleted = ref(false);
const { state, hydrateFromInstitution, discardEmptyIdentifiers } = useInstitutionUpsertForm();

watch(institutionId, () => {
  hasHydrated.value = false;
  didSave.value = false;
  institutionDeleted.value = false;
});

watch(() => institutionQuery.data, (institution) => {
  if (!institution || hasHydrated.value) return;
  hydrateFromInstitution(institution);
  hasHydrated.value = true;
  form.value?.clear();
}, { immediate: true });

usePreventRouteNavigation({
  isSubmitting: computed(() => form.value?.loading ?? false),
  isDirty: computed(() => !institutionDeleted.value && (form.value?.dirty ?? false)),
  title: "Discard institution changes?",
  description: "You have unsaved institution changes that will be lost if you leave this page."
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const institution = institutionQuery.data;
  if (!institution) return [];
  return [
    { label: "Institutions", to: { name: "institutions" }, icon: "i-lucide-building-2" },
    { label: institution.name, to: { name: "institutions-id", params: { id: institution.id } } },
    { label: "Settings" }
  ];
});

async function onSubmit(event: FormSubmitEvent<InstitutionFormValues>) {
  if (institutionId.value == null) return;

  submitError.value = null;
  didSave.value = false;
  const startedAt = performance.now();

  try {
    await updateInstitution.mutateAsync({
      institutionId: institutionId.value,
      input: {
        name: event.data.name,
        identifiers: event.data.identifiers
      }
    });
    captureAnalyticsEvent("institution_settings:institution_update", {}, {
      operationStartedAt: startedAt
    });
    if (institutionQuery.isSuccess) {
      hydrateFromInstitution(institutionQuery.data);
    }
    didSave.value = true;
  } catch (error) {
    captureAnalyticsEvent("institution_settings:institution_update_fail", getAnalyticsErrorProperties(error), {
      operationStartedAt: startedAt
    });

    if (!setBackendValidationErrors(error)) {
      submitError.value = error instanceof Error ? error.message : "Failed to update institution";
    }
    throw error;
  }
}
</script>
