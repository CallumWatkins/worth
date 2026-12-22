import type { Form } from "@nuxt/ui";

export function useBackendValidationErrors<S>(
  form: Ref<Pick<Form<S>, "setErrors"> | null | undefined>,
  resolveField: (path: string) => string = (path) => path
) {
  return (error: unknown) => {
    const issues = extractValidationIssues(error);
    if (!issues.length) return false;

    form.value?.setErrors(issues.map((issue) => ({
      name: resolveField(issue.field),
      message: issue.message
    })));
    return true;
  };
}
