import type { SnapshotImportPreviewDto } from "~/generated/bindings";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { DOMWrapper, flushPromises } from "@vue/test-utils";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { UFileUpload } from "#components";
import ImportDialog from "~/components/Accounts/Snapshots/Import/Dialog.vue";
import { commands } from "~/generated/bindings";

const source = {
  kind: "csv",
  file_name: "balances.csv",
  content: "Date,Balance\n2026-01-09,2.00\n",
  has_header_row: true
};

const row = {
  source_row_number: 2,
  raw_date: "2026-01-09",
  raw_amount: "2.00",
  date: "2026-01-09",
  balance_minor: 200,
  previous_balance_minor: null,
  issues: [],
  warnings: []
};
const existing = { id: 7, date: "2026-01-09", created_at: new Date("2026-01-09") };

afterEach(() => vi.restoreAllMocks());

async function reviewCsv(preview: SnapshotImportPreviewDto) {
  // Nuxt UI creates a preview URL. Node's URL API rejects happy-dom File objects.
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:balances");
  vi.spyOn(commands, "accountSnapshotImportInspect").mockResolvedValue({
    status: "ok",
    data: {
      kind: "csv",
      file_name: source.file_name,
      columns: [
        { index: 0, name: "Date", sample_values: ["2026-01-09"] },
        { index: 1, name: "Balance", sample_values: ["2.00"] }
      ],
      sample_rows: [{ source_row_number: 2, values: ["2026-01-09", "2.00"] }],
      guesses: {
        date_column: "Date",
        amount_column: "Balance",
        date_format: "yyyy_mm_dd",
        balance_format: "thousands_comma_decimal_dot",
        timestamp_missing_timezone_policy: null,
        duplicate_date_policy: null
      },
      total_rows: 1
    }
  });
  const loadPreview = vi.spyOn(commands, "accountSnapshotImportPreview")
    .mockResolvedValue({ status: "ok", data: preview });
  const commit = vi.spyOn(commands, "accountSnapshotImportCommit").mockResolvedValue({
    status: "ok",
    data: { created_count: 0, overwritten_count: 1, skipped_count: 0 }
  });

  const wrapper = await mountSuspended(ImportDialog, {
    props: { open: true, accountId: 42, currencyCode: "GBP" }
  });
  onTestFinished(() => wrapper.unmount());
  const dialog = await vi.waitFor(() => new DOMWrapper(document.body).get("[role=dialog]"));
  const button = (label: string) => {
    const match = dialog.findAll<HTMLButtonElement>("button").find((item) => item.text().startsWith(label));
    if (!match) throw new Error(`Missing button: ${label}`);
    return match;
  };

  await button("CSV file").trigger("click");
  const file = new File([source.content], source.file_name, { type: "text/csv" });
  wrapper.getComponent(UFileUpload).vm.$emit("update:modelValue", file);
  await vi.waitFor(() => expect(button("Continue").element.disabled).toBe(false));
  await button("Continue").trigger("click");
  await flushPromises();
  await button("Continue").trigger("click");
  await flushPromises();

  return { wrapper, dialog, button, loadPreview, commit };
}

test("requires fresh overwrite consent after returning to CSV options and previewing again", async () => {
  const { wrapper, dialog, button, loadPreview, commit } = await reviewCsv({
    summary: { total_rows: 1, create_count: 0, overwrite_count: 1, skip_count: 0, invalid_count: 0 },
    rows: [{ ...row, action: "overwrite", existing_snapshot: { ...existing, balance_minor: 100 } }]
  });
  expect(dialog.text()).toContain("overwrite 1 existing snapshot");
  expect(button("Import snapshots").element.disabled).toBe(true);
  await dialog.get("[role=checkbox]").trigger("click");
  expect(button("Import snapshots").element.disabled).toBe(false);

  await button("Back").trigger("click");
  await button("Continue").trigger("click");
  await flushPromises();

  expect(loadPreview).toHaveBeenCalledTimes(2);
  expect(loadPreview).toHaveBeenLastCalledWith(42, source, expect.objectContaining({
    existing_date_policy: "overwrite",
    overwrite_existing_confirmed: false
  }));
  expect(commit).not.toHaveBeenCalled();
  expect(button("Import snapshots").element.disabled).toBe(true);
  await dialog.get("[role=checkbox]").trigger("click");
  await button("Import snapshots").trigger("click");
  await vi.waitFor(() => expect(wrapper.emitted("update:open")).toEqual([[false]]));
  expect(commit).toHaveBeenCalledOnce();
  const [account, file, options] = commit.mock.calls[0]!;
  expect(account).toBe(42);
  expect(file).toEqual(source);
  expect(options).toMatchObject({
    source: { date_column: "Date", amount_column: "Balance" },
    existing_date_policy: "overwrite",
    overwrite_existing_confirmed: true
  });
});

test("lets the user finish an unchanged CSV preview without writing anything", async () => {
  const { wrapper, dialog, button, commit } = await reviewCsv({
    summary: { total_rows: 1, create_count: 0, overwrite_count: 0, skip_count: 1, invalid_count: 0 },
    rows: [{ ...row, action: "skip_unchanged", existing_snapshot: { ...existing, balance_minor: 200 } }]
  });

  expect(dialog.text()).toContain("No changes to import");
  await button("Done").trigger("click");
  await flushPromises();
  expect(wrapper.emitted("update:open")).toEqual([[false]]);
  expect(commit).not.toHaveBeenCalled();
});
