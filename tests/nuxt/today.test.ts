import { useQueryClient } from "@tanstack/vue-query";
import { expect, onTestFinished, test, vi } from "vitest";
import { nextTick } from "vue";
import { useNuxtApp } from "#app";
import { queryKeys } from "~/utils/query";

test("refreshes the dashboard on focus after sleeping through local midnight", async () => {
  const client = useNuxtApp().vueApp.runWithContext(useQueryClient);
  const queryKey = queryKeys.dashboard.summary();
  const summary = {
    queryKey,
    queryFn: () => "new day"
  };
  vi.useFakeTimers({ toFake: ["Date"] });
  onTestFinished(() => {
    vi.useRealTimers();
    client.removeQueries({ queryKey });
    window.dispatchEvent(new Event("focus"));
  });

  vi.setSystemTime(new Date(2025, 6, 1, 23, 55));
  window.dispatchEvent(new Event("focus"));
  await nextTick();
  client.setQueryData(queryKey, "yesterday");

  window.dispatchEvent(new Event("focus"));
  await nextTick();
  expect(await client.fetchQuery(summary)).toBe("yesterday");

  vi.setSystemTime(new Date(2025, 6, 2, 0, 5));
  window.dispatchEvent(new Event("focus"));
  await nextTick();
  expect(await client.fetchQuery(summary)).toBe("new day");
});
