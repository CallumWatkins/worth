import type { AccountBalanceSnapshotDto } from "~/generated/bindings";
import { parseDate } from "@internationalized/date";
import { QueryClient, VUE_QUERY_CLIENT } from "@tanstack/vue-query";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { createApp, effectScope, nextTick, ref } from "vue";
import { useSnapshotsAddForm } from "~/composables/useSnapshotsAddForm";
import { commands } from "~/generated/bindings";
import { queryKeys } from "~/utils/query";

afterEach(() => vi.restoreAllMocks());

async function openForm(snapshots: AccountBalanceSnapshotDto[] = []) {
  const open = ref(false);
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const app = createApp({}).provide(VUE_QUERY_CLIENT, client);
  const scope = effectScope();
  onTestFinished(() => {
    scope.stop();
    client.clear();
  });

  const form = app.runWithContext(() => scope.run(() => useSnapshotsAddForm({
    open,
    accountId: ref(42),
    openedDate: ref(null),
    closedDate: ref(null),
    snapshots: ref(snapshots)
  }))!);

  open.value = true;
  await nextTick();
  return { form, client, open };
}

test("applies changes to the latest staged balance and omits the blank trailing row", async () => {
  const create = vi.spyOn(commands, "accountSnapshotsCreate").mockResolvedValue({ status: "ok", data: null });
  const { form, open } = await openForm([
    { id: 1, date: "2024-02-27", balance_minor: 500, created_at: new Date("2024-02-27") }
  ]);

  form.onRowChangeUpdate(0, -5.01);
  form.addRow(0);
  form.onRowChangeUpdate(1, 0.30);
  form.addRow(1);
  await form.onSubmit();

  expect(create).toHaveBeenCalledExactlyOnceWith(42, { snapshots: [
    { date: "2024-02-28", balance_minor: -1, overwrite_existing: false },
    { date: "2024-02-29", balance_minor: 29, overwrite_existing: false }
  ] });
  expect(open.value).toBe(false);
});

test("requires confirmation and only authorises overwrites for conflicting dates", async () => {
  const create = vi.spyOn(commands, "accountSnapshotsCreate").mockResolvedValue({ status: "ok", data: null });
  const { form } = await openForm([
    { id: 1, date: "2025-03-02", balance_minor: 500, created_at: new Date("2025-03-02") }
  ]);
  form.onRowDateUpdate(0, parseDate("2025-03-02"));
  form.onRowAmountUpdate(0, 6);
  form.addRow(0);
  form.onRowChangeUpdate(1, 1);

  await form.onSubmit();
  expect(create).not.toHaveBeenCalled();
  expect(form.overwriteConfirmationError.value).toBe("Confirm overwrite to continue");

  form.overwriteExistingConfirmed.value = true;
  await form.onSubmit();
  expect(create).toHaveBeenCalledExactlyOnceWith(42, { snapshots: [
    { date: "2025-03-02", balance_minor: 600, overwrite_existing: true },
    { date: "2025-03-03", balance_minor: 700, overwrite_existing: false }
  ] });
});

async function openFormWithConfirmedOverwrite() {
  const create = vi.spyOn(commands, "accountSnapshotsCreate").mockResolvedValue({ status: "ok", data: null });
  const { form } = await openForm([
    { id: 1, date: "2025-01-01", balance_minor: 100, created_at: new Date("2025-01-01") },
    { id: 2, date: "2025-01-02", balance_minor: 200, created_at: new Date("2025-01-02") }
  ]);
  form.onRowDateUpdate(0, parseDate("2025-01-01"));
  form.onRowAmountUpdate(0, 3);
  expect(form.hasOverwriteConflicts.value).toBe(true);
  form.overwriteExistingConfirmed.value = true;
  await nextTick();
  return { form, create };
}

test("does not carry overwrite consent into a new batch after removing every row", async () => {
  const { form, create } = await openFormWithConfirmedOverwrite();
  form.removeRow(0);
  await nextTick();
  expect(form.hasOverwriteConflicts.value).toBe(false);
  form.onRowDateUpdate(0, parseDate("2025-01-02"));
  form.onRowAmountUpdate(0, 4);
  await nextTick();
  await form.onSubmit();

  expect(create).not.toHaveBeenCalled();
  expect(form.overwriteConfirmationError.value).toBe("Confirm overwrite to continue");
});

test("switching to a different conflicting date requires fresh confirmation", async () => {
  const { form, create } = await openFormWithConfirmedOverwrite();
  form.onRowDateUpdate(0, parseDate("2025-01-02"));
  await form.onSubmit();

  expect(create).not.toHaveBeenCalled();
  expect(form.overwriteConfirmationError.value).toBe("Confirm overwrite to continue");
});

test("a second conflicting date requires confirmation once its row is active", async () => {
  const { form, create } = await openFormWithConfirmedOverwrite();
  form.addRow(0);
  expect(form.overwriteExistingConfirmed.value).toBe(true);

  form.onRowAmountUpdate(1, 4);
  await form.onSubmit();

  expect(create).not.toHaveBeenCalled();
  expect(form.overwriteConfirmationError.value).toBe("Confirm overwrite to continue");
});

test("removing a conflicting date preserves confirmation for the remaining overwrite", async () => {
  const { form, create } = await openFormWithConfirmedOverwrite();
  form.addRow(0);
  form.onRowAmountUpdate(1, 4);
  form.overwriteExistingConfirmed.value = true;

  form.removeRow(1);
  await form.onSubmit();

  expect(create).toHaveBeenCalledExactlyOnceWith(42, { snapshots: [
    { date: "2025-01-01", balance_minor: 300, overwrite_existing: true }
  ] });
});

test("editing a balance and adding a non-conflicting date preserve confirmation", async () => {
  const { form, create } = await openFormWithConfirmedOverwrite();
  form.onRowAmountUpdate(0, 5);
  form.addRow(0);
  form.onRowDateUpdate(1, parseDate("2025-01-03"));
  form.onRowAmountUpdate(1, 6);
  await nextTick();
  await form.onSubmit();

  expect(create).toHaveBeenCalledExactlyOnceWith(42, { snapshots: [
    { date: "2025-01-01", balance_minor: 500, overwrite_existing: true },
    { date: "2025-01-03", balance_minor: 600, overwrite_existing: false }
  ] });
});

test.each([
  ["2025-01-02", "Duplicate date"],
  ["2025-01-01", "Snapshots must stay in ascending date order"]
])("blocks the whole batch when the second date is invalid (%s)", async (secondDate, error) => {
  const create = vi.spyOn(commands, "accountSnapshotsCreate");
  const { form } = await openForm();
  form.onRowDateUpdate(0, parseDate("2025-01-02"));
  form.onRowAmountUpdate(0, 2);
  form.addRow(0);
  form.onRowDateUpdate(1, parseDate(secondDate));
  form.onRowAmountUpdate(1, 3);

  await form.onSubmit();

  expect(form.rowStates.value[1]?.dateError).toBe(error);
  expect(create).not.toHaveBeenCalled();
});

test("keeps the draft on failure and refreshes affected views only after a successful retry", async () => {
  const create = vi.spyOn(commands, "accountSnapshotsCreate")
    .mockResolvedValueOnce({ status: "error", error: "Db" })
    .mockResolvedValueOnce({ status: "ok", data: null });
  const { form, open, client } = await openForm();
  const views = [
    queryKeys.accounts.snapshots(42),
    queryKeys.dashboard.summary(),
    queryKeys.institutions.list(),
    queryKeys.search.get("Savings")
  ];
  const settings = queryKeys.settings.get();
  for (const key of [...views, settings]) client.setQueryData(key, "cached");
  const read = async (queryKey: readonly unknown[]) => client.fetchQuery({ queryKey, queryFn: () => "refreshed" });

  form.onRowDateUpdate(0, parseDate("2025-03-03"));
  form.onRowAmountUpdate(0, 9.87);
  await form.onSubmit();
  expect(form.submitError.value).toBe("Database error");
  expect(open.value).toBe(true);
  for (const key of views) expect(await read(key), key[0]).toBe("cached");

  await form.onSubmit();
  expect(create).toHaveBeenNthCalledWith(2, 42, { snapshots: [
    { date: "2025-03-03", balance_minor: 987, overwrite_existing: false }
  ] });
  expect(open.value).toBe(false);
  for (const key of views) expect(await read(key), key[0]).toBe("refreshed");
  expect(await read(settings)).toBe("cached");
});
