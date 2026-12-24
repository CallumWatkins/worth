import { useQueryClient } from "@tanstack/vue-query";
import posthog from "posthog-js";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { useNuxtApp } from "#app";
import { unwrapResult } from "~/composables/useApi";
import { queryKeys } from "~/utils/query";

const report = vi.spyOn(posthog, "captureException");
beforeEach(() => {
  report.mockClear();
});

test("shows validation details locally and only reports curated messages", () => {
  const message = "Account Holiday Fund already exists at Example Bank";
  const validation = [
    { field: "name", message, telemetry_message: "Duplicate name" },
    { field: "identifiers.0.value", message: "Invalid value GB00TEST", telemetry_message: null }
  ];

  expect(() => unwrapResult({ status: "error", error: { Validation: validation } }, "accountsCreate"))
    .toThrow(message);

  expect(report).toHaveBeenCalledOnce();
  const [exception, properties] = report.mock.calls[0]!;
  expect(exception).toBeInstanceOf(Error);
  expect(exception).toHaveProperty("message", "API command failed: Validation");
  expect(properties?.validation_messages).toContain("Duplicate name");
  expect(JSON.stringify([exception, properties])).not.toMatch(/Holiday Fund|Example Bank|GB00TEST/);
});

test.each([
  [queryKeys.search.get("Holiday Fund"), ["search", "get", ":query"]],
  [queryKeys.accounts.get(7182), ["accounts", ":accountId", "get"]]
] as const)("removes personal values from failed query reports for %j", async (queryKey, redacted) => {
  const client = useNuxtApp().vueApp.runWithContext(useQueryClient);
  onTestFinished(() => client.removeQueries({ queryKey }));
  const failure = new Error("Query failed");

  await expect(client.fetchQuery({ queryKey, queryFn: () => {
    throw failure;
  } })).rejects.toBe(failure);

  expect(report).toHaveBeenCalledExactlyOnceWith(failure, {
    handled_by_app: true,
    source: "vue_query",
    query_key: redacted
  });
});
