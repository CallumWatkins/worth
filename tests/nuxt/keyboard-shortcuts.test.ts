import { mountSuspended } from "@nuxt/test-utils/runtime";
import { expect, onTestFinished, test, vi } from "vitest";
import { defineComponent } from "vue";
import ImportDialog from "~/components/Accounts/Snapshots/Import/Dialog.vue";
import KeyboardShortcutsDialog from "~/components/App/KeyboardShortcutsDialog.vue";
import { cancelActiveConfirmDialog, useConfirmDialog } from "~/composables/useConfirmDialog";
import { useContextualKeyboardShortcuts } from "~/composables/useKeyboardShortcuts";

async function mountPage() {
  const addSnapshot = vi.fn();
  const page = await mountSuspended(defineComponent({
    setup() {
      useContextualKeyboardShortcuts([
        { label: "Add new snapshot", combos: [["ctrl", "N"]], handler: addSnapshot }
      ]);
      return () => null;
    }
  }));
  onTestFinished(() => page.unmount());
  return addSnapshot;
}

function pressCtrlN() {
  const event = new KeyboardEvent("keydown", { key: "n", ctrlKey: true, cancelable: true });
  window.dispatchEvent(event);
  return event;
}

function toggleHelp() {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "?" }));
}

test("help lists page shortcuts without letting them run behind the dialog", async () => {
  const addSnapshot = await mountPage();
  const help = await mountSuspended(KeyboardShortcutsDialog);
  onTestFinished(() => help.unmount());

  toggleHelp();
  await vi.waitFor(() => {
    const actions = document.querySelector("[role=dialog]")?.textContent;
    expect(actions).toContain("Open settings");
    expect(actions).toContain("Add new snapshot");
  });
  pressCtrlN();
  expect(addSnapshot).not.toHaveBeenCalled();

  toggleHelp();
  await vi.waitFor(() => expect(document.querySelector("[role=dialog]")).toBeNull());
  pressCtrlN();
  expect(addSnapshot).toHaveBeenCalledOnce();
});

test("dismissing an underlying dialog only changes the shortcut list when help reopens", async () => {
  await mountPage();
  const help = await mountSuspended(KeyboardShortcutsDialog);
  onTestFinished(() => help.unmount());
  const confirm = useConfirmDialog();
  const result = confirm({ title: "Discard changes?" });
  onTestFinished(() => {
    cancelActiveConfirmDialog();
  });

  toggleHelp();
  await vi.waitFor(() => expect(document.body.textContent).toContain("Show keyboard shortcuts"));
  expect(document.body.textContent).not.toContain("Add new snapshot");

  cancelActiveConfirmDialog();
  await result;
  expect(document.body.textContent).not.toContain("Add new snapshot");

  toggleHelp();
  await vi.waitFor(() => expect(document.body.textContent).not.toContain("Show keyboard shortcuts"));
  toggleHelp();
  await vi.waitFor(() => expect(document.body.textContent).toContain("Add new snapshot"));
  toggleHelp();
});

test("the page leaves shortcuts to the import dialog until it closes", async () => {
  const addSnapshot = await mountPage();
  const dialog = await mountSuspended(ImportDialog, {
    props: { open: true, accountId: 42, currencyCode: "GBP" }
  });
  onTestFinished(() => dialog.unmount());

  const event = pressCtrlN();
  expect(addSnapshot).not.toHaveBeenCalled();
  expect(event.defaultPrevented).toBe(false);

  await dialog.setProps({ open: false });
  pressCtrlN();
  expect(addSnapshot).toHaveBeenCalledOnce();
});

test("a standalone confirmation dialog blocks page shortcuts until dismissed", async () => {
  const addSnapshot = await mountPage();
  const confirm = useConfirmDialog();
  const result = confirm({ title: "Discard changes?" });
  onTestFinished(() => {
    cancelActiveConfirmDialog();
  });

  pressCtrlN();
  expect(addSnapshot).not.toHaveBeenCalled();

  cancelActiveConfirmDialog();
  await result;
  pressCtrlN();
  expect(addSnapshot).toHaveBeenCalledOnce();
});
