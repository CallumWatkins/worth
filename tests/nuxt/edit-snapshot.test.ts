import { parseDate } from "@internationalized/date";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { DOMWrapper, flushPromises } from "@vue/test-utils";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { nextTick } from "vue";
import { UInputDate, UInputNumber } from "#components";
import EditDialog from "~/components/Accounts/Snapshots/EditDialog.vue";
import { commands } from "~/generated/bindings";

afterEach(() => vi.restoreAllMocks());

async function openEditor() {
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
        { id: 2, date: "2025-05-02", balance_minor: 870, created_at: new Date("2025-05-02") },
        { id: 3, date: "2025-05-03", balance_minor: 921, created_at: new Date("2025-05-03") }
      ]
    }
  });
  onTestFinished(() => wrapper.unmount());
  await wrapper.setProps({ open: true });

  const dialog = await vi.waitFor(() => new DOMWrapper(document.body).get("[role=dialog]"));
  const save = dialog.findAll("button").find((button) => button.text() === "Save changes")!;
  const selectDate = async (date: string) => {
    wrapper.getComponent(UInputDate).vm.$emit("update:modelValue", parseDate(date));
    await nextTick();
  };
  return { wrapper, update, dialog, save, selectDate };
}

test("requires confirmation before moving a snapshot onto an occupied day", async () => {
  const { wrapper, update, dialog, save, selectDate } = await openEditor();
  await selectDate("2025-05-02");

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

test("requires fresh confirmation when the new date would overwrite a different snapshot", async () => {
  const { update, dialog, save, selectDate } = await openEditor();
  await selectDate("2025-05-02");
  expect(dialog.text()).toContain("overwrite the existing snapshot from 02 May 2025 at £8.70");
  await dialog.get("[role=checkbox]").trigger("click");
  expect(dialog.get("[role=checkbox]").attributes("aria-checked")).toBe("true");

  await selectDate("2025-05-03");
  expect(dialog.text()).toContain("overwrite the existing snapshot from 03 May 2025 at £9.21");
  await save.trigger("click");
  await flushPromises();

  expect(update).not.toHaveBeenCalled();
  expect(dialog.text()).toContain("Confirm overwrite to continue");
});

test("returning to a previously confirmed date requires fresh confirmation", async () => {
  const { dialog, selectDate } = await openEditor();
  await selectDate("2025-05-02");
  await dialog.get("[role=checkbox]").trigger("click");
  expect(dialog.get("[role=checkbox]").attributes("aria-checked")).toBe("true");

  await selectDate("2025-05-04");
  await selectDate("2025-05-02");
  expect(dialog.get("[role=checkbox]").attributes("aria-checked")).toBe("false");
});

test("changing only the balance preserves overwrite confirmation", async () => {
  const { wrapper, dialog, update, save, selectDate } = await openEditor();
  await selectDate("2025-05-02");
  await dialog.get("[role=checkbox]").trigger("click");
  wrapper.getComponent(UInputNumber).vm.$emit("update:modelValue", 4.5);
  await nextTick();
  await save.trigger("click");
  await flushPromises();

  expect(update).toHaveBeenCalledExactlyOnceWith(42, 1, {
    date: "2025-05-02",
    balance_minor: 450,
    overwrite_existing: true
  });
});
