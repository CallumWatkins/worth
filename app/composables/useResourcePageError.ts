import type { QueryKey } from "@tanstack/vue-query";
import type { Ref } from "vue";
import { useQueryClient } from "@tanstack/vue-query";
import { ApiCommandError } from "~/composables/useApi";

interface UseResourcePageErrorOptions {
  resourceName: string
  resourceId: Readonly<Ref<number | null>>
  resourceQueryKey: Readonly<Ref<QueryKey>>
  resourceIsError: Readonly<Ref<boolean>>
  resourceError: Readonly<Ref<unknown>>
  fallbackErrorMessage: string
  invalidIdMessage?: string
  notFoundMessage?: string
}

const isApiNotFoundError = (error: unknown): boolean => {
  return error instanceof ApiCommandError && error.apiError === "NotFound";
};

export const useResourcePageError = ({
  resourceName,
  resourceId,
  resourceQueryKey,
  resourceIsError,
  resourceError,
  fallbackErrorMessage,
  invalidIdMessage,
  notFoundMessage
}: UseResourcePageErrorOptions) => {
  const resourceNameLower = resourceName.toLowerCase();
  const nuxtError = useError();
  const queryClient = useQueryClient();
  let failedQueryKey: QueryKey | undefined;

  // A failed refetch retains the old data and error, which can resurface on the next visit.
  onUnmounted(() => {
    if (!failedQueryKey) return;

    queryClient.removeQueries({
      queryKey: failedQueryKey,
      exact: true,
      type: "inactive",
      fetchStatus: "idle",
      predicate: (query) => query.state.status === "error"
    });
  });

  watchEffect(() => {
    if (nuxtError.value) return;

    if (resourceId.value === null) {
      showError(createError({
        status: 404,
        statusText: `${resourceName} not found`,
        message: invalidIdMessage ?? `The ${resourceNameLower} ID is missing or invalid.`,
        data: {
          source: "resource_page",
          resource: resourceNameLower,
          reason: "invalid_id"
        },
        fatal: true
      }));
      return;
    }

    if (!resourceIsError.value) return;
    failedQueryKey = resourceQueryKey.value;

    if (isApiNotFoundError(resourceError.value)) {
      showError(createError({
        status: 404,
        statusText: `${resourceName} not found`,
        message: notFoundMessage ?? `The ${resourceNameLower} with ID ${resourceId.value} does not exist.`,
        data: {
          source: "resource_page",
          resource: resourceNameLower,
          reason: "api_not_found"
        },
        fatal: true
      }));
      return;
    }

    const error = resourceError.value;
    showError(createError({
      status: 500,
      statusText: `Could not load ${resourceNameLower}`,
      message: error instanceof Error && error.message.length
        ? error.message
        : fallbackErrorMessage,
      data: {
        source: "resource_page",
        resource: resourceNameLower,
        reason: "load_failed"
      },
      fatal: true
    }));
  });
};
