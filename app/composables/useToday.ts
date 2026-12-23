import { createSharedComposable, useEventListener } from "@vueuse/core";

export const useToday = createSharedComposable(() => {
  const today = ref(getTodayCalendarDateIsoString());
  let timer: number;

  function refresh() {
    window.clearTimeout(timer);
    const now = new Date();
    today.value = getTodayCalendarDateIsoString();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    timer = window.setTimeout(refresh, midnight.getTime() - now.getTime());
  }

  refresh();
  useEventListener(window, "focus", refresh);
  onScopeDispose(() => window.clearTimeout(timer));

  return readonly(today);
});
