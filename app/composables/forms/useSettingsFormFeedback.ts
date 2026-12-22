import type { Form } from "@nuxt/ui";

export type SettingsSaveResult
  = | { status: "saved" }
    | { status: "invalid", count: number }
    | { status: "failed", message: string };

// Each picker registers one field with Nuxt UI, even for nested validation paths.
function resolveField(path: string) {
  return path.replace(/^(institution|labels)\..+$/, "$1");
}

export function useSettingsFormFeedback<S>(
  form: Ref<Pick<Form<S>, "getErrors" | "setErrors"> | null | undefined>,
  state: object
) {
  const saveResult = shallowRef<SettingsSaveResult | null>(null);
  const setBackendValidationErrors = useBackendValidationErrors(form, resolveField);

  // Hydration also changes the form. Clear before the submit handler reports success.
  watch(state, () => {
    saveResult.value = null;
  }, { flush: "sync" });

  function onValidationError() {
    // A field can fail several rules but only displays one inline message.
    const fields = new Set(form.value?.getErrors().map((error) => resolveField(error.name ?? "")));
    saveResult.value = { status: "invalid", count: fields.size };
  }

  function onSaveError(error: unknown, fallback: string) {
    if (setBackendValidationErrors(error)) {
      onValidationError();
      return;
    }

    saveResult.value = { status: "failed", message: error instanceof Error ? error.message : fallback };
  }

  return { saveResult, onValidationError, onSaveError };
}
