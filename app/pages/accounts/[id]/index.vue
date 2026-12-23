<template>
  <UContainer>
    <div v-if="accountQuery.isSuccess" class="pt-6">
      <UBreadcrumb :items="breadcrumbItems" />
    </div>

    <UPageHeader
      v-if="accountQuery.isSuccess"
      :ui="{
        root: 'pb-0 border-none',
        description: 'mt-1'
      }"
    >
      <template #title>
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-balance">{{ accountQuery.data.name }}</span>
          <UBadge
            v-if="isClosed"
            variant="subtle"
            color="warning"
            class="translate-y-px"
            :title="`Closed on ${formatShortDate(accountQuery.data.closed_date)}`"
          >
            Closed
          </UBadge>
        </div>
      </template>

      <template #description>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>{{ headerDescription }}</span>
          <AccountsBadges :labels="accountQuery.data.labels" :account-name="accountQuery.data.name" clickable />
        </div>
      </template>

      <template #links>
        <UButton
          label="Settings"
          icon="i-lucide-settings"
          color="neutral"
          variant="subtle"
          :to="{ name: 'accounts-id-settings', params: { id: accountQuery.data.id } }"
        />
      </template>
    </UPageHeader>

    <UPageBody class="space-y-8">
      <template v-if="accountQuery.isSuccess">
        <div class="flex flex-wrap justify-start gap-4 *:max-w-73 *:flex-[1_1_fit-content]">
          <UPageCard
            title="Current balance"
            variant="subtle"
            :ui="{ title: 'text-muted text-sm whitespace-nowrap' }"
          >
            <template #description>
              <div class="text-xl font-bold text-default whitespace-nowrap">
                {{ formatCurrencyMinor(accountQuery.data.latest_balance_minor, accountQuery.data.currency_code) }}
              </div>
              <div v-if="accountQuery.data.latest_snapshot_date != null" class="text-xs text-muted mt-1">
                As of {{ formatShortDate(accountQuery.data.latest_snapshot_date) }}
              </div>
            </template>
          </UPageCard>

          <UPageCard
            title="Institution"
            :description="accountQuery.data.institution.name"
            :to="{ name: 'institutions-id', params: { id: accountQuery.data.institution.id } }"
            variant="subtle"
            :ui="{
              title: 'text-muted text-sm whitespace-nowrap',
              description: 'text-xl font-bold text-default text-balance'
            }"
          />

          <UPageCard
            title="Account type"
            variant="subtle"
            :ui="{
              title: 'text-muted text-sm whitespace-nowrap',
              description: 'mt-2'
            }"
          >
            <template #description>
              <div class="flex items-center gap-2">
                <UBadge
                  variant="subtle"
                  color="neutral"
                  size="xl"
                  :class="ACCOUNT_TYPE_META[accountQuery.data.account_type.name].badgeClass"
                >
                  {{ ACCOUNT_TYPE_META[accountQuery.data.account_type.name].label }}
                </UBadge>
              </div>
            </template>
          </UPageCard>

          <UPageCard
            v-if="accountQuery.data.opened_date != null || accountQuery.data.closed_date != null"
            title="Account dates"
            variant="subtle"
            :ui="{
              title: 'text-muted text-sm whitespace-nowrap',
              description: 'space-y-2'
            }"
          >
            <template #description>
              <div v-if="accountQuery.data.opened_date != null" class="flex items-baseline justify-between gap-2">
                <span class="text-xs uppercase tracking-wide text-muted">Opened</span>
                <span class="font-bold text-xl whitespace-nowrap">{{ formatShortDate(accountQuery.data.opened_date) }}</span>
              </div>
              <div v-if="accountQuery.data.closed_date != null" class="flex items-baseline justify-between gap-2">
                <span class="text-xs uppercase tracking-wide text-muted">{{ isClosed ? "Closed" : "Closes" }}</span>
                <span class="font-bold text-xl whitespace-nowrap">{{ formatShortDate(accountQuery.data.closed_date) }}</span>
              </div>
            </template>
          </UPageCard>

          <UPageCard
            title="30-day change"
            variant="subtle"
            :ui="{
              title: 'text-muted text-sm whitespace-nowrap'
            }"
          >
            <template #description>
              <div
                v-if="accountQuery.data.monthly_change_minor !== 0"
                class="text-xl font-bold whitespace-nowrap"
                :class="accountQuery.data.monthly_change_minor > 0 ? 'text-success' : 'text-error'"
              >
                {{ formatCurrencyMinor(accountQuery.data.monthly_change_minor, accountQuery.data.currency_code, { signDisplay: "always" }) }}
              </div>
              <div v-else class="text-xl font-bold text-default">
                No change
              </div>
              <div class="text-xs text-muted mt-1">
                Over the last 30 days
              </div>
            </template>
          </UPageCard>
        </div>

        <IdentifiersDetails
          :key="accountQuery.data.id"
          title="Account details"
          :settings-link="{ name: 'accounts-id-settings', params: { id: accountQuery.data.id }, hash: '#account-details' }"
          :identifiers="accountQuery.data.identifiers"
        />

        <EmptyPageState
          v-if="snapshotsQuery.isSuccess && snapshotsQuery.data.length === 0"
          icon="i-lucide-chart-line"
          title="No snapshots yet"
          description="Add balance snapshots to start building this account's history."
        >
          <template #actions>
            <div class="flex flex-wrap justify-center gap-2">
              <UButton
                icon="i-lucide-plus"
                size="lg"
                @click="addSnapshotsOpen = true"
              >
                Add snapshots
              </UButton>
              <UButton
                icon="i-lucide-file-input"
                size="lg"
                color="neutral"
                variant="subtle"
                @click="importSnapshotsOpen = true"
              >
                Import
              </UButton>
            </div>
          </template>
        </EmptyPageState>

        <template v-else>
          <UPageCard
            :ui="{
              container: 'min-w-0',
              body: 'w-full',
              spotlight: 'bg-default/95'
            }"
          >
            <template #body>
              <div class="flex flex-row items-center justify-between">
                <div>
                  <div class="text-base font-semibold text-highlighted">
                    Balance over time
                  </div>
                  <div class="text-[15px] text-muted mt-1">
                    Balance trend
                    <template v-if="balanceOverTimePeriod === '1M'">
                      over the last month
                    </template>
                    <template v-else-if="balanceOverTimePeriod === '6M'">
                      over the last 6 months
                    </template>
                    <template v-else-if="balanceOverTimePeriod === '1Y'">
                      over the last year
                    </template>
                    <template v-else-if="balanceOverTimePeriod === 'MAX'">
                      since your first snapshot
                    </template>
                  </div>
                </div>
                <div class="ml-6 shrink-0">
                  <UTabs
                    v-model="balanceOverTimePeriod"
                    :items="balanceOverTimePeriodItems"
                    :content="false"
                    color="neutral"
                    size="sm"
                    :ui="{
                      indicator: 'bg-inverted/10',
                      label: 'text-toned'
                    }"
                  />
                </div>
              </div>
            </template>

            <UAlert
              v-if="balanceOverTimeQuery.isError"
              class="mb-4"
              color="error"
              variant="subtle"
              orientation="horizontal"
              title="Could not load balance history"
              :actions="hasErrorDetailsSurvey ? [getErrorDetailsSurveyAction()] : []"
            />

            <div v-if="!balanceOverTimeQuery.data?.length && !balanceOverTimeQuery.isError" class="h-[300px] flex items-center justify-center text-muted">
              <div class="inline-flex items-center gap-2">
                <UIcon
                  v-if="balanceOverTimeQuery.isFetching"
                  name="i-lucide-loader-2"
                  class="size-4 animate-spin text-muted"
                />
                <span v-else>No data</span>
              </div>
            </div>

            <div v-else-if="balanceOverTimeQuery.data?.length" ref="balanceOverTimeChartFrame" class="h-[300px] w-full min-w-0">
              <VChart
                v-if="balanceOverTimeChartFrameWidth > 0"
                :key="`${balanceOverTimePeriod}:${balanceOverTimeQuery.data.length}`"
                :option="balanceOverTimeOption"
                autoresize
                style="height: 100%; width: 100%"
              />
            </div>
          </UPageCard>

          <UPageCard
            :ui="{ body: 'w-full' }"
          >
            <template #body>
              <div class="relative flex flex-row items-center justify-between focus-within:z-2">
                <div>
                  <div class="text-base font-semibold text-highlighted">
                    Balances
                  </div>
                  <div class="text-[15px] text-muted mt-1">
                    {{ balancesDescription }}
                  </div>
                </div>
                <div class="flex flex-row flex-wrap gap-3 items-end">
                  <UFormField name="viewType" label="View" :ui="{ label: 'text-muted' }">
                    <UTabs
                      v-model="tableView"
                      :items="tableViewItems"
                      :content="false"
                      color="neutral"
                      size="sm"
                    />
                  </UFormField>
                  <div class="flex items-center gap-2">
                    <UFormField name="groupBy" label="Group by" :ui="{ label: 'text-muted' }">
                      <USelect
                        v-model="balanceGroupBy"
                        :items="balanceGroupByItems"
                        class="w-44"
                        color="neutral"
                        variant="subtle"
                        :ui="{ base: 'min-h-9 ring-0' }"
                      />
                    </UFormField>
                  </div>
                  <div v-if="tableView === 'snapshots'" class="flex items-center gap-2">
                    <UFieldGroup>
                      <UButton
                        icon="i-lucide-plus"
                        :disabled="!accountQuery.data"
                        @click="addSnapshotsOpen = true"
                      >
                        Add snapshots
                      </UButton>
                      <UDropdownMenu :items="addSnapshotsMenuItems" :content="endPopupContent">
                        <UButton
                          icon="i-lucide-chevron-down"
                          :disabled="!accountQuery.data"
                          aria-label="More snapshot add options"
                        />
                      </UDropdownMenu>
                    </UFieldGroup>
                    <UButton
                      v-if="selectedSnapshotCount"
                      color="error"
                      variant="subtle"
                      icon="i-lucide-trash-2"
                      @click="openSnapshotDeleteDialog(selectedSnapshotIds)"
                    >
                      Delete selected ({{ selectedSnapshotCount }})
                    </UButton>
                  </div>
                </div>
              </div>

              <UAlert
                v-if="snapshotsQuery.isError"
                class="mb-4"
                color="error"
                variant="subtle"
                orientation="horizontal"
                title="Could not load snapshots"
                :actions="hasErrorDetailsSurvey ? [getErrorDetailsSurveyAction()] : []"
              />

              <UTable
                v-if="snapshotsQuery.data?.length"
                v-model:sorting="tableSorting"
                v-model:column-visibility="balanceColumnVisibility"
                :data="balanceTableData"
                :columns="balanceTableColumns"
                :grouping="balanceGrouping"
                :grouping-options="balanceGroupingOptions"
                :ui="{ root: 'min-w-full', td: 'empty:p-0' }"
                virtualize
                sticky
                class="max-h-[500px] overflow-auto"
              >
                <template #date-cell="{ row }">
                  <div class="flex items-center gap-2">
                    <span
                      class="inline-block"
                      :style="{ width: `calc(${row.depth} * 1rem)` }"
                    />

                    <template v-if="row.getIsGrouped()">
                      <UButton
                        variant="outline"
                        color="neutral"
                        size="xs"
                        class="shrink-0"
                        :icon="row.getIsExpanded() ? 'i-lucide-minus' : 'i-lucide-plus'"
                        :class="!row.getCanExpand() ? 'invisible' : ''"
                        :ui="{ base: 'p-0 rounded-sm', leadingIcon: 'size-4' }"
                        @click.stop="row.toggleExpanded()"
                      />

                      <span class="font-semibold text-highlighted">
                        {{ balanceGroupLabel(row) }}
                      </span>
                      <UBadge v-if="tableView === 'snapshots'" variant="subtle" color="neutral" size="sm">
                        {{ row.subRows.length }}
                      </UBadge>
                    </template>

                    <span v-else class="text-highlighted">
                      {{ formatShortDate(row.original.date) }}
                    </span>
                  </div>
                </template>

                <template #balance-cell="{ row }">
                  <span v-if="row.getIsGrouped()" class="font-semibold text-highlighted">
                    <span v-if="!groupedEndBalanceMinor(row)" class="text-muted">—</span>
                    <span v-else>{{ formatCurrencyMinor(groupedEndBalanceMinor(row)!, accountQuery.data.currency_code) }}</span>
                  </span>
                  <span v-else>
                    {{ formatCurrencyMinor(row.original.balance_minor, accountQuery.data.currency_code) }}
                  </span>
                </template>

                <template #change-cell="{ row }">
                  <template v-if="row.getIsGrouped()">
                    <span v-if="!groupedChangeMinor(row)" class="text-muted">—</span>
                    <span v-else :class="groupedChangeMinor(row)! >= 0 ? 'text-success' : 'text-error'">
                      {{ formatCurrencyMinor(groupedChangeMinor(row)!, accountQuery.data.currency_code, { signDisplay: "always" }) }}
                    </span>
                  </template>

                  <template v-else>
                    <span v-if="!row.original.change_minor" class="text-muted">—</span>
                    <span v-else :class="row.original.change_minor >= 0 ? 'text-success' : 'text-error'">
                      {{ formatCurrencyMinor(row.original.change_minor, accountQuery.data.currency_code, { signDisplay: "always" }) }}
                    </span>
                  </template>
                </template>
              </UTable>

              <div v-if="tableView === 'snapshots' && selectedSnapshotCount" class="mt-3 text-sm text-muted">
                {{ selectedSnapshotCount }} snapshot{{ selectedSnapshotCount === 1 ? '' : 's' }} selected
              </div>
            </template>
          </UPageCard>
        </template>

        <AccountsSnapshotsAddDialog
          v-model:open="addSnapshotsOpen"
          :account-id="accountId"
          :opened-date="accountQuery.data.opened_date"
          :closed-date="accountQuery.data.closed_date"
          :currency-code="accountCurrencyCode"
          :snapshots="snapshotsQuery.data ?? []"
        />

        <AccountsSnapshotsImportDialog
          v-model:open="importSnapshotsOpen"
          :account-id="accountId"
          :currency-code="accountCurrencyCode"
        />

        <AccountsSnapshotsEditDialog
          v-model:open="editSnapshotOpen"
          :account-id="accountId"
          :snapshot-id="editSnapshotId"
          :opened-date="accountQuery.data.opened_date"
          :closed-date="accountQuery.data.closed_date"
          :currency-code="accountCurrencyCode"
          :snapshots="snapshotsQuery.data ?? []"
        />

        <AccountsSnapshotsDeleteDialog
          v-model:open="deleteSnapshotsOpen"
          :account-id="accountId"
          :currency-code="accountCurrencyCode"
          :snapshots="deleteDialogSnapshots"
        />
      </template>
    </UPageBody>
  </UContainer>
</template>

<script lang="ts" setup>
import type { BreadcrumbItem, SelectItem, TableColumn, TableRow, TabsItem } from "@nuxt/ui";
import type { Column, GroupingOptions } from "@tanstack/vue-table";
import type { AccountBalanceSnapshotDto, BalanceOverTimePeriod, BalancePointDto } from "~/generated/bindings";
import type { AccountBreadcrumbContext } from "~/middleware/accountBreadcrumbContext.global";
import { useQuery } from "@tanstack/vue-query";
import { getGroupedRowModel } from "@tanstack/vue-table";
import { useElementSize } from "@vueuse/core";
import { h, resolveComponent } from "vue";
import { useLocaleFormatters } from "~/composables/useLocaleFormatters";

interface BalanceRowBase {
  date: string
  balance_minor: number
  change_minor: number | null
}

interface SnapshotBalanceRow extends BalanceRowBase {
  kind: "snapshot"
  snapshot_id: number
  created_at: Date
}

interface DailyBalanceRow extends BalanceRowBase {
  kind: "daily"
}

type BalanceRow = SnapshotBalanceRow | DailyBalanceRow;

type BalanceGroupBy = "none" | "month" | "year";

const endPopupContent = useAppPopupContent({ align: "end" });

const route = useRoute("accounts-id");
const api = useApi();
const accountBreadcrumbContext = useState<AccountBreadcrumbContext | null>("accountBreadcrumbContext", () => null);
const { formatCurrency, formatCurrencyMinor, formatDate, formatShortDate } = useLocaleFormatters();
const { hasErrorDetailsSurvey, getErrorDetailsSurveyAction } = useErrorDetailsSurvey();

const UButton = resolveComponent("UButton");
const UCheckbox = resolveComponent("UCheckbox");
const UDropdownMenu = resolveComponent("UDropdownMenu");

const accountId = useRouteParamInt(route, "id");

const accountQueryKey = computed(() => queryKeys.accounts.get(accountId.value!));
const accountQuery = proxyRefs(useQuery({
  queryKey: accountQueryKey,
  enabled: computed(() => accountId.value !== null),
  queryFn: async () => api.accountsGet(accountId.value!)
}));

const today = useToday();
const isClosed = computed(() => isAccountClosed(accountQuery.data?.closed_date, today.value));
const accountCurrencyCode = computed(() => accountQuery.data?.currency_code ?? "GBP");
const addSnapshotsOpen = ref(false);
const importSnapshotsOpen = ref(false);
const editSnapshotOpen = ref(false);
const editSnapshotId = ref<number | null>(null);
const deleteSnapshotsOpen = ref(false);
const deleteSnapshotIds = ref<number[]>([]);
const selectedSnapshotRowIds = ref<Record<string, boolean>>({});

watch(accountId, () => {
  addSnapshotsOpen.value = false;
  importSnapshotsOpen.value = false;
  editSnapshotOpen.value = false;
  editSnapshotId.value = null;
  deleteSnapshotsOpen.value = false;
  deleteSnapshotIds.value = [];
  selectedSnapshotRowIds.value = {};
});

useResourcePageError({
  resourceName: "Account",
  resourceId: accountId,
  resourceQueryKey: accountQueryKey,
  resourceIsError: computed(() => accountQuery.isError),
  resourceError: computed(() => accountQuery.error),
  fallbackErrorMessage: "Could not load account"
});

const snapshotsQuery = proxyRefs(useQuery({
  queryKey: computed(() => queryKeys.accounts.snapshots(accountId.value!)),
  enabled: computed(() => accountQuery.isSuccess),
  queryFn: async () => api.accountSnapshotsList(accountId.value!)
}));

const balanceOverTimePeriod = ref<BalanceOverTimePeriod>("6M");

const balanceOverTimeQuery = proxyRefs(useQuery({
  queryKey: computed(() => queryKeys.accounts.balanceOverTime(accountId.value!, balanceOverTimePeriod.value)),
  enabled: computed(() => accountQuery.isSuccess),
  queryFn: async ({ queryKey: [, queryAccountId, , period] }) => api.accountBalanceOverTime(queryAccountId.value, period.value)
}));

useContextualKeyboardShortcuts([
  {
    label: "Add new snapshot",
    combos: [["meta", "N"]],
    handler: () => {
      if (accountQuery.isSuccess) {
        addSnapshotsOpen.value = true;
      }
    }
  }
]);

// Only show chart once parent element has a width to ensure entrance animation works
const balanceOverTimeChartFrame = ref<HTMLElement | null>(null);
const { width: balanceOverTimeChartFrameWidth } = useElementSize(balanceOverTimeChartFrame);

const balanceOverTimePeriodItems: TabsItem[] = [
  { label: "1M", value: "1M" },
  { label: "6M", value: "6M" },
  { label: "1Y", value: "1Y" },
  { label: "MAX", value: "MAX" }
];

const addSnapshotsMenuItems = computed(() => [
  {
    label: "Import snapshots",
    icon: "i-lucide-file-input",
    onSelect: () => {
      importSnapshotsOpen.value = true;
    }
  }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const account = accountQuery.data;
  if (!account) return [];

  const context = accountBreadcrumbContext.value;
  if (context && context.accountId === account.id && context.institutionId === account.institution.id) {
    return [
      { label: "Institutions", to: { name: "institutions" }, icon: "i-lucide-building-2" },
      { label: account.institution.name, to: { name: "institutions-id", params: { id: account.institution.id } } },
      { label: account.name }
    ];
  }

  return [
    { label: "Accounts", to: { name: "accounts" }, icon: "i-lucide-wallet" },
    { label: account.name }
  ];
});

const headerDescription = computed(() => {
  const account = accountQuery.data;
  if (!account) return "";
  return `${account.institution.name} • ${ACCOUNT_TYPE_META[account.account_type.name].label}`;
});

const chartMeta = computed(() => {
  const kind = accountQuery.data?.account_type.name;
  if (!kind) {
    return {
      color: "#22c55e",
      glow: "rgba(34, 197, 94, 0.55)",
      glowFill: "rgba(34, 197, 94, 0.5)",
      glowEmphasis: "rgba(34, 197, 94, 0.85)",
      glowTransparent: "rgba(34, 197, 94, 0)"
    };
  }
  return ACCOUNT_TYPE_META[kind];
});

const balanceOverTimeOption = computed<ECOption>(() => {
  const points = balanceOverTimeQuery.data ?? [];
  const values = points.map((p) => [p.date, convertCurrencyMinorUnitsToMajorAmount(p.balance_minor)]);

  return {
    backgroundColor: "transparent",
    tooltip: {
      ...DARK_CHART_TOOLTIP,
      trigger: "axis",
      axisPointer: {
        type: "line",
        lineStyle: { color: "rgba(244, 244, 245, 0.25)" },
        label: {
          formatter: ({ value }) => formatShortDate(new Date(value))
        }
      },
      valueFormatter: (value) => formatCurrency(value as number, accountCurrencyCode.value)
    },
    grid: {
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      outerBoundsMode: "same",
      outerBoundsContain: "axisLabel"
    },
    xAxis: {
      type: "time",
      axisTick: { show: false },
      axisLine: { show: false },
      splitLine: { show: false }
    },
    yAxis: {
      type: "value",
      show: true,
      scale: true,
      axisTick: { show: false },
      axisLine: {
        show: false
      },
      axisLabel: {
        color: "#a3a3a3",
        formatter: (value: number) => {
          return formatCurrency(value, accountCurrencyCode.value);
        }
      },
      splitLine: {
        show: true,
        lineStyle: { color: "rgba(244, 244, 245, 0.06)" }
      },
      minInterval: 50
    },
    series: [
      {
        name: "Balance",
        type: "line",
        silent: true,
        data: values,
        smooth: true,
        showSymbol: false,
        markLine: {
          z: 1,
          silent: true,
          symbol: "none",
          label: { show: false },
          lineStyle: {
            color: "rgba(244, 244, 245, 0.15)",
            width: 1,
            type: "solid"
          },
          data: [{ yAxis: 0 }]
        },
        lineStyle: {
          width: 5,
          color: chartMeta.value.color,
          shadowBlur: 10,
          shadowColor: chartMeta.value.glow,
          shadowOffsetX: 0,
          shadowOffsetY: 0
        },
        itemStyle: { color: chartMeta.value.color },
        areaStyle: {
          // Keep the fill on its intended side even when balances cross zero.
          origin: accountQuery.data?.account_classification === "liability" ? "end" : "start",
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: accountQuery.data?.account_classification === "liability"
              ? [
                { offset: 0, color: chartMeta.value.glowTransparent },
                { offset: 1, color: chartMeta.value.glowFill }
              ]
              : [
                { offset: 0, color: chartMeta.value.glowFill },
                { offset: 1, color: chartMeta.value.glowTransparent }
              ]
          }
        }
      }
    ]
  };
});

const tableView = ref<"snapshots" | "daily">("snapshots");
const tableViewItems = ref<TabsItem[]>([
  { label: "Snapshots", value: "snapshots" },
  { label: "Daily", value: "daily" }
]);

const selectedSnapshotIds = computed(() => {
  return Object.entries(selectedSnapshotRowIds.value)
    .filter(([, selected]) => selected)
    .map(([snapshotId]) => Number.parseInt(snapshotId, 10))
    .filter((snapshotId) => Number.isFinite(snapshotId));
});

const selectedSnapshotCount = computed(() => selectedSnapshotIds.value.length);
const allSnapshotsSelected = computed(() => {
  const totalSnapshots = (snapshotsQuery.data ?? []).length;
  return totalSnapshots > 0 && selectedSnapshotCount.value === totalSnapshots;
});
const someSnapshotsSelected = computed(() => {
  return selectedSnapshotCount.value > 0 && !allSnapshotsSelected.value;
});

const deleteDialogSnapshots = computed<AccountBalanceSnapshotDto[]>(() => {
  const byId = new Map((snapshotsQuery.data ?? []).map((snapshot) => [snapshot.id, snapshot]));
  return deleteSnapshotIds.value
    .map((snapshotId) => byId.get(snapshotId) ?? null)
    .filter((snapshot): snapshot is AccountBalanceSnapshotDto => snapshot != null)
    .sort((left, right) => left.date.localeCompare(right.date));
});

watch([() => snapshotsQuery.data, tableView], () => {
  if (tableView.value !== "snapshots") {
    selectedSnapshotRowIds.value = {};
    return;
  }

  const validIds = new Set((snapshotsQuery.data ?? []).map((snapshot) => String(snapshot.id)));
  selectedSnapshotRowIds.value = Object.fromEntries(
    Object.entries(selectedSnapshotRowIds.value).filter(([snapshotId, selected]) => selected && validIds.has(snapshotId))
  );
}, { immediate: true });

function isSnapshotSelected(snapshotId: number) {
  return !!selectedSnapshotRowIds.value[String(snapshotId)];
}

function setSnapshotSelected(snapshotId: number, selected: boolean) {
  const key = String(snapshotId);
  if (selected) {
    selectedSnapshotRowIds.value = { ...selectedSnapshotRowIds.value, [key]: true };
    return;
  }

  const next = { ...selectedSnapshotRowIds.value };
  delete next[key];
  selectedSnapshotRowIds.value = next;
}

function toggleAllSnapshots(selected: boolean) {
  if (!selected) {
    selectedSnapshotRowIds.value = {};
    return;
  }

  selectedSnapshotRowIds.value = Object.fromEntries(
    (snapshotsQuery.data ?? []).map((snapshot) => [String(snapshot.id), true])
  );
}

function groupedSnapshotIds(row: TableRow<BalanceRow>) {
  return row.getLeafRows()
    .map((leafRow) => leafRow.original)
    .filter(isSnapshotBalanceRow)
    .map((snapshotRow) => snapshotRow.snapshot_id);
}

function groupedSnapshotSelectionState(row: TableRow<BalanceRow>) {
  const snapshotIds = groupedSnapshotIds(row);
  if (!snapshotIds.length) return false;

  const selectedCount = snapshotIds.filter((snapshotId) => isSnapshotSelected(snapshotId)).length;
  if (selectedCount === 0) return false;
  if (selectedCount === snapshotIds.length) return true;
  return "indeterminate" as const;
}

function setGroupedSnapshotsSelected(row: TableRow<BalanceRow>, selected: boolean) {
  const snapshotIds = groupedSnapshotIds(row);
  if (!snapshotIds.length) return;

  const next = { ...selectedSnapshotRowIds.value };
  for (const snapshotId of snapshotIds) {
    const key = String(snapshotId);
    if (selected) next[key] = true;
    else delete next[key];
  }
  selectedSnapshotRowIds.value = next;
}

function openSnapshotEditor(snapshotId: number) {
  editSnapshotId.value = snapshotId;
  editSnapshotOpen.value = true;
}

function openSnapshotDeleteDialog(snapshotIds: number[]) {
  deleteSnapshotIds.value = [...new Set(snapshotIds)];
  deleteSnapshotsOpen.value = deleteSnapshotIds.value.length > 0;
}

const balanceGroupByItems = ref<SelectItem[]>([
  { label: "None", value: "none" },
  { label: "Month", value: "month" },
  { label: "Year", value: "year" }
]);
const balanceGroupBy = ref<BalanceGroupBy>("none");

const derivedDailyPoints = computed<BalancePointDto[]>(() => {
  const snaps = snapshotsQuery.data ?? [];
  if (!snaps.length) return [];

  // Pick one balance per day; if multiple snapshots share a date, keep the latest created_at.
  const byDate = new Map<string, { balance_minor: number, created_at: Date }>();
  let minDate: string | null = null;
  let maxDate: string | null = null;

  for (const s of snaps) {
    const date = String(s.date ?? "");
    if (!date) continue;

    if (minDate == null || date < minDate) minDate = date;
    if (maxDate == null || date > maxDate) maxDate = date;

    const existing = byDate.get(date);
    if (!existing) {
      byDate.set(date, { balance_minor: s.balance_minor, created_at: s.created_at });
      continue;
    }
    if (s.created_at.getTime() > existing.created_at.getTime()) {
      byDate.set(date, { balance_minor: s.balance_minor, created_at: s.created_at });
    }
  }

  if (minDate == null) return [];

  const today = getTodayCalendarDateIsoString();
  let endDate = today;
  if (maxDate != null && maxDate > endDate) endDate = maxDate;

  const startMs = getUtcMillisecondsFromCalendarDateIsoString(minDate);
  const endMs = getUtcMillisecondsFromCalendarDateIsoString(endDate);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return [];

  const out: BalancePointDto[] = [];
  let last: number | null = null;
  for (let ms = startMs; ms <= endMs; ms += 86400000) {
    const iso = getCalendarDateIsoStringFromUtcMilliseconds(ms);
    const v = byDate.get(iso)?.balance_minor;
    if (typeof v === "number") last = v;
    out.push({ date: iso, balance_minor: last ?? 0 });
  }

  return out;
});

const balancesDescription = computed(() => {
  if (tableView.value === "snapshots") {
    return "All stored balance snapshots";
  }
  return "Daily balances (all time)";
});

const balanceGrouping = computed(() => {
  if (balanceGroupBy.value === "month") {
    return ["month_group"];
  }
  if (balanceGroupBy.value === "year") {
    return ["year_group"];
  }
  return [];
});

const balanceGroupingOptions = ref<GroupingOptions>({
  groupedColumnMode: "remove",
  getGroupedRowModel: getGroupedRowModel()
});

const balanceColumnVisibility = ref<Record<string, boolean>>({
  month_group: false,
  year_group: false
});

const snapshotTableRows = computed<SnapshotBalanceRow[]>(() => {
  const snaps = snapshotsQuery.data ?? [];
  // Backend returns DESC by date; compute change vs previous snapshot in time (older snapshot).
  return snaps.map((s, idx) => {
    const next = snaps[idx + 1];
    const change_minor = next ? (s.balance_minor - next.balance_minor) : null;
    return {
      kind: "snapshot",
      snapshot_id: s.id,
      created_at: s.created_at,
      date: s.date,
      balance_minor: s.balance_minor,
      change_minor
    };
  });
});

const dailyTableRows = computed<DailyBalanceRow[]>(() => {
  const points = derivedDailyPoints.value ?? [];
  if (!points.length) return [];

  const out: DailyBalanceRow[] = [];
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i]!;
    const prev = i > 0 ? points[i - 1] : undefined;
    const change_minor = prev ? (p.balance_minor - prev.balance_minor) : null;
    out.push({
      kind: "daily",
      date: p.date,
      balance_minor: p.balance_minor,
      change_minor
    });
  }

  return out;
});

const balanceTableData = computed<BalanceRow[]>(() => {
  if (tableView.value === "snapshots") {
    return snapshotTableRows.value;
  }
  return dailyTableRows.value;
});

const balanceGroupStatsByKey = computed(() => {
  const mode = balanceGroupBy.value;
  if (mode === "none") {
    return new Map<string, { endBalance_minor: number, changeFromPrevGroup_minor: number | null }>();
  }

  const rows = balanceTableData.value;
  if (!rows.length) {
    return new Map<string, { endBalance_minor: number, changeFromPrevGroup_minor: number | null }>();
  }

  const keyOf = (r: BalanceRow) => (mode === "month" ? r.date.slice(0, 7) : r.date.slice(0, 4));

  // Iterate oldest -> newest (table rows are newest -> oldest).
  const endBalanceByKey = new Map<string, number>();
  const order: string[] = [];

  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i]!;
    const key = keyOf(r);
    if (!endBalanceByKey.has(key)) {
      order.push(key);
    }
    // As we walk forward in time, this ends up being the latest balance in the group.
    endBalanceByKey.set(key, r.balance_minor);
  }

  const out = new Map<string, { endBalance_minor: number, changeFromPrevGroup_minor: number | null }>();
  let prevEnd: number | null = null;

  for (const key of order) {
    const endBalance_minor = endBalanceByKey.get(key)!;
    const changeFromPrevGroup_minor = prevEnd == null ? null : (endBalance_minor - prevEnd);
    out.set(key, { endBalance_minor, changeFromPrevGroup_minor });
    prevEnd = endBalance_minor;
  }

  return out;
});

function groupKeyFromTableRow(row: TableRow<BalanceRow>) {
  const id = row.groupingColumnId;
  if (id == null) return null;
  const key = row.getValue<string>(id);
  if (!key) return null;
  return { id, key };
}

function balanceGroupLabel(row: TableRow<BalanceRow>) {
  const k = groupKeyFromTableRow(row);
  if (!k) return "";

  if (k.id === "month_group") {
    const [y, m] = k.key.split("-");
    const year = Number(y);
    const month = Number(m);

    if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
      return k.key;
    }

    return formatDate(`${k.key}-01`, { month: "short", year: "numeric" }, k.key);
  }
  return k.key;
}

function groupedEndBalanceMinor(row: TableRow<BalanceRow>) {
  const k = groupKeyFromTableRow(row);
  if (!k) return null;
  return balanceGroupStatsByKey.value.get(k.key)?.endBalance_minor ?? null;
}

function groupedChangeMinor(row: TableRow<BalanceRow>) {
  const k = groupKeyFromTableRow(row);
  if (!k) return null;
  return balanceGroupStatsByKey.value.get(k.key)?.changeFromPrevGroup_minor ?? null;
}

function isSnapshotBalanceRow(row: BalanceRow): row is SnapshotBalanceRow {
  return row.kind === "snapshot";
}

const tableSorting = ref([
  {
    id: "date",
    desc: true
  }
]);

function sortableHeader(column: Column<BalanceRow, unknown>, label: string) {
  const isSorted = column.getIsSorted();

  return h(UButton, {
    color: "neutral",
    variant: "ghost",
    label,
    trailing: isSorted !== false,
    trailingIcon: isSorted !== false
      ? (isSorted === "asc"
        ? "i-lucide-arrow-up-narrow-wide"
        : "i-lucide-arrow-down-wide-narrow")
      : undefined,
    class: "-mx-2.5",
    onClick: () => {
      const current = column.getIsSorted();
      if (current === "desc") {
        column.clearSorting();
        return;
      }
      column.toggleSorting(current === "asc");
    }
  });
}

function snapshotRowActions(row: SnapshotBalanceRow) {
  return [
    {
      type: "label" as const,
      label: "Actions"
    },
    {
      label: "Edit snapshot",
      icon: "i-lucide-pencil",
      onSelect: () => openSnapshotEditor(row.snapshot_id)
    },
    {
      label: "Delete snapshot",
      icon: "i-lucide-trash-2",
      color: "error" as const,
      onSelect: () => openSnapshotDeleteDialog([row.snapshot_id])
    }
  ];
}

const balanceTableColumns = computed<TableColumn<BalanceRow>[]>(() => [
  {
    id: "month_group",
    accessorFn: (row) => row.date.slice(0, 7),
    enableSorting: false
  },
  {
    id: "year_group",
    accessorFn: (row) => row.date.slice(0, 4),
    enableSorting: false
  },
  ...(tableView.value === "snapshots"
    ? [{
      id: "select",
      enableSorting: false,
      meta: {
        class: {
          th: "w-auto",
          td: "w-auto"
        }
      },
      header: () => h(UCheckbox, {
        modelValue: someSnapshotsSelected.value ? "indeterminate" : allSnapshotsSelected.value,
        "onUpdate:modelValue": (value: boolean | "indeterminate") => toggleAllSnapshots(value === true),
        "aria-label": "Select all snapshots"
      }),
      cell: ({ row }: { row: TableRow<BalanceRow> }) => {
        if (row.getIsGrouped()) {
          return h(UCheckbox, {
            modelValue: groupedSnapshotSelectionState(row),
            "onUpdate:modelValue": (value: boolean | "indeterminate") => setGroupedSnapshotsSelected(row, value === true),
            "aria-label": "Select grouped snapshots"
          });
        }

        const originalRow = row.original;
        if (!isSnapshotBalanceRow(originalRow)) return null;

        return h(UCheckbox, {
          modelValue: isSnapshotSelected(originalRow.snapshot_id),
          "onUpdate:modelValue": (value: boolean | "indeterminate") => setSnapshotSelected(originalRow.snapshot_id, value === true),
          "aria-label": `Select snapshot ${originalRow.snapshot_id}`
        });
      }
    } satisfies TableColumn<BalanceRow>]
    : []),
  {
    accessorKey: "date",
    header: ({ column }) => sortableHeader(column, "Date"),
    meta: {
      class: {
        th: "w-full",
        td: "w-full"
      }
    }
  },
  {
    id: "balance",
    accessorKey: "balance_minor",
    header: ({ column }) => sortableHeader(column, "Balance"),
    meta: {
      class: {
        th: "w-auto",
        td: "text-right w-auto"
      }
    }
  },
  {
    id: "change",
    accessorKey: "change_minor",
    header: ({ column }) => sortableHeader(column, "Change"),
    meta: {
      class: {
        th: "w-auto",
        td: "text-right w-auto"
      }
    }
  },
  ...(tableView.value === "snapshots"
    ? [{
      id: "actions",
      enableSorting: false,
      meta: {
        class: {
          th: "w-auto",
          td: "text-right w-auto"
        }
      },
      header: "",
      cell: ({ row }: { row: TableRow<BalanceRow> }) => {
        const originalRow = row.original;
        if (row.getIsGrouped() || !isSnapshotBalanceRow(originalRow)) return null;

        return h(UDropdownMenu, {
          items: snapshotRowActions(originalRow),
          content: endPopupContent.value,
          "aria-label": "Snapshot actions"
        }, () => h(UButton, {
          icon: "i-lucide-ellipsis-vertical",
          color: "neutral",
          variant: "ghost",
          "aria-label": "Snapshot actions"
        }));
      }
    } satisfies TableColumn<BalanceRow>]
    : [])
]);
</script>
