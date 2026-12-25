import { mountSuspended } from "@nuxt/test-utils/runtime";
import { useQueryClient } from "@tanstack/vue-query";
import { DOMWrapper, flushPromises } from "@vue/test-utils";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { useNuxtApp } from "#app";
import DeleteDialog from "~/components/Accounts/DeleteDialog.vue";
import { commands } from "~/generated/bindings";
import { queryKeys } from "~/utils/query";

afterEach(() => {
  vi.restoreAllMocks();
  useNuxtApp().vueApp.runWithContext(useQueryClient).removeQueries({ queryKey: queryKeys.accounts.deletePreview(42) });
});

async function openDialog() {
  const wrapper = await mountSuspended(DeleteDialog, {
    props: { accountId: 42, open: true, analyticsCategory: "accounts" }
  });
  onTestFinished(() => wrapper.unmount());

  // Nuxt UI renders the modal in a portal outside the mounted component.
  const dialog = await vi.waitFor(() => new DOMWrapper(document.body).get("[role=dialog]"));
  return { wrapper, dialog, submit: dialog.get<HTMLButtonElement>("button[type=submit]") };
}

test("blocks permanent deletion when the affected snapshots cannot be loaded", async () => {
  vi.spyOn(commands, "accountsDeletePreview").mockResolvedValue({ status: "error", error: "Db" });
  const remove = vi.spyOn(commands, "accountsDelete");
  const { dialog, submit } = await openDialog();

  await vi.waitFor(() => expect(dialog.text()).toContain("Could not load deletion details"));
  expect(submit.element.disabled).toBe(true);
  await dialog.get("form").trigger("submit");
  await flushPromises();
  expect(remove).not.toHaveBeenCalled();
});

test("shows the impact, requires confirmation, and lets the user retry a failed deletion", async () => {
  const preview = vi.spyOn(commands, "accountsDeletePreview").mockResolvedValue({
    status: "ok",
    data: { id: 42, name: "Savings", institution_name: "Example Bank", snapshot_count: 17 }
  });
  const remove = vi.spyOn(commands, "accountsDelete")
    .mockResolvedValueOnce({ status: "error", error: "Db" })
    .mockResolvedValueOnce({ status: "ok", data: null });
  const { dialog, submit, wrapper } = await openDialog();

  const input = await vi.waitFor(() => dialog.get("input"));
  expect(preview).toHaveBeenCalledWith(42);
  expect(dialog.text()).toContain("Account: Savings");
  expect(dialog.text()).toContain("Snapshots: 17");
  expect(dialog.text()).toContain("Example Bank will not be deleted");
  await input.setValue("delet");
  expect(submit.element.disabled).toBe(true);
  await dialog.get("form").trigger("submit");
  await flushPromises();
  expect(remove).not.toHaveBeenCalled();

  await input.setValue("delete");
  expect(submit.element.disabled).toBe(false);

  await submit.trigger("click");
  await vi.waitFor(() => expect(dialog.text()).toContain("Database error"));
  expect(wrapper.emitted("deleted")).toBeUndefined();
  expect(wrapper.emitted("update:open")).toBeUndefined();

  await submit.trigger("click");
  await vi.waitFor(() => expect(wrapper.emitted("deleted")).toHaveLength(1));
  expect(remove.mock.calls).toEqual([[42], [42]]);
  expect(wrapper.emitted("update:open")).toEqual([[false]]);
});
