import { parseDate } from "@internationalized/date";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { DOMWrapper } from "@vue/test-utils";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { nextTick } from "vue";
import { UInputDate } from "#components";
import EditDialog from "~/components/Accounts/Snapshots/EditDialog.vue";
import { commands } from "~/generated/bindings";

afterEach(() => vi.restoreAllMocks());

test("requires confirmation before moving a snapshot onto an occupied day", async () => {
  const update = vi.spyOn(commands, "accountSnapshotUpdate").mockResolvedValue({ status: "ok", data: null });
  const wrapper = await mountSuspended(EditDialog, {
    props: {
      open: false,
      accountId: 42,
      snapshotId: 1,
      openedDate: null,
      closedDate: null,
      currencyCode: "GBP",
      snapshots: [
        { id: 1, date: "2025-05-01", balance_minor: 245, created_at: new Date("2025-05-01") },
        { id: 2, date: "2025-05-02", balance_minor: 870, created_at: new Date("2025-05-02") }
      ]
    }
  });
  onTestFinished(() => wrapper.unmount());
  await wrapper.setProps({ open: true });

  const dialog = await vi.waitFor(() => new DOMWrapper(document.body).get("[role=dialog]"));
  const save = dialog.findAll("button").find((button) => button.text() === "Save changes")!;
  wrapper.getComponent(UInputDate).vm.$emit("update:modelValue", parseDate("2025-05-02"));
  await nextTick();

  expect(dialog.text()).toContain("overwrite the existing snapshot from 02 May 2025 at £8.70");
  await save.trigger("click");
  expect(dialog.text()).toContain("Confirm overwrite to continue");
  expect(update).not.toHaveBeenCalled();

  await dialog.get("[role=checkbox]").trigger("click");
  await save.trigger("click");
  await vi.waitFor(() => expect(wrapper.emitted("update:open")).toEqual([[false]]));
  expect(update).toHaveBeenCalledExactlyOnceWith(42, 1, {
    date: "2025-05-02",
    balance_minor: 245,
    overwrite_existing: true
  });
});
