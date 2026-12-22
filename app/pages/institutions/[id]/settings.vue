<template>
  <UContainer>
    <div v-if="institutionQuery.isSuccess" class="pt-6">
      <UBreadcrumb :items="breadcrumbItems" />
    </div>

    <SettingsFormHeader
      v-if="institutionQuery.isSuccess"
      title="Institution settings"
      :description="institutionQuery.data.name"
      :form-id="formId"
      :result="saveResult"
      :disabled="!hasHydrated || form?.loading"
    />

    <UPageBody class="space-y-6 max-w-3xl">
      <UTheme v-if="institutionQuery.isSuccess && hasHydrated" :props="settingsFormPopupDefaults">
        <UForm
          :id="formId"
          ref="form"
          :schema="institutionFormSchema"
          :state="state"
          :validate-on="['blur']"
          :validate-on-input-delay="0"
          class="space-y-6"
          @submit="onSubmit"
          @submit.capture="discardEmptyIdentifiers"
          @error="onValidationError"
        >
          <UPageCard title="General">
            <UAlert
              v-if="saveResult?.status === 'failed'"
              color="error"
              variant="subtle"
              orientation="horizontal"
              :title="saveResult.message"
              :actions="hasErrorDetailsSurvey ? [getErrorDetailsSurveyAction()] : []"
            />

            <UFormField v-bind="settingsFormFieldProps" label="Institution name" name="name">
              <UInput v-model="state.name" v-bind="settingsNameInputProps" />
            </UFormField>
          </UPageCard>

          <UPageCard id="institution-details" title="Institution details" class="scroll-mt-6">
            <UFormField name="identifiers">
              <IdentifiersEditor
                :key="institutionQuery.data.id"
                v-model="state.identifiers"
                :suggestions="INSTITUTION_IDENTIFIER_SUGGESTIONS"
                placeholder="e.g. customer number"
                @remove="form?.clear(/^identifiers(\.|$)/)"
                @reorder="form?.clear(/^identifiers(\.|$)/)"
              />
            </UFormField>
          </UPageCard>
        </UForm>

        <UPageCard title="Actions">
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
      </UTheme>
    </UPageBody>
  </UContainer>
</template>

<script lang="ts" setup>
import type { BreadcrumbItem, FormSubmitEvent } from "@nuxt/ui";
import type { ComponentExposed } from "vue-component-type-helpers";
import { useQuery } from "@tanstack/vue-query";
import { UForm } from "#components";

const route = useRoute("institutions-id-settings");
const formId = useId();
const api = useApi();
const { updateInstitution } = useInstitutionMutations();
const { hasErrorDetailsSurvey, getErrorDetailsSurveyAction } = useErrorDetailsSurvey();
const { captureAnalyticsEvent } = useAnalytics();
const form = useTemplateRef<ComponentExposed<typeof UForm<typeof institutionFormSchema>>>("form");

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

const hasHydrated = ref(false);
const deleteOpen = ref(false);
const institutionDeleted = ref(false);
const { state, hydrateFromInstitution, discardEmptyIdentifiers } = useInstitutionUpsertForm();
const { saveResult, onValidationError, onSaveError } = useSettingsFormFeedback(form, state);

watch(institutionId, () => {
  hasHydrated.value = false;
  saveResult.value = null;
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

  saveResult.value = null;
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
    saveResult.value = { status: "saved" };
  } catch (error) {
    captureAnalyticsEvent("institution_settings:institution_update_fail", getAnalyticsErrorProperties(error), {
      operationStartedAt: startedAt
    });

    onSaveError(error, "Failed to update institution");
    throw error;
  }
}
</script>
