import type { Router } from "vue-router";
import type { NavigationLayerOptions } from "~/composables/useNavigationLayers";
import { expect, test } from "vitest";
import { ref, shallowRef } from "vue";
import { createHistoryNavigation } from "~/utils/history-navigation";

function setup(paths = ["/", "/accounts"], initialIndex = paths.length - 1) {
  let index = initialIndex;
  const before = new Set<() => void>();
  const after = new Set<() => void>();
  const errors = new Set<() => void>();
  const requested: number[] = [];
  const route = ref({ fullPath: paths[index]! });
  const layer = shallowRef<NavigationLayerOptions | null>(null);
  const confirmation = ref(false);
  const history = {
    get location() {
      return paths[index]!;
    },
    get state() {
      return { back: paths[index - 1] ?? null, forward: paths[index + 1] ?? null };
    }
  };
  let closeCount = 0;
  const router = {
    options: { history },
    currentRoute: route,
    back: () => requested.push(-1),
    forward: () => requested.push(1),
    beforeEach: (guard: () => void) => {
      before.add(guard);
      return () => before.delete(guard);
    },
    afterEach: (guard: () => void) => {
      after.add(guard);
      return () => after.delete(guard);
    },
    onError: (guard: () => void) => {
      errors.add(guard);
      return () => errors.delete(guard);
    }
  };
  // Deliver native history events and router callbacks separately to simulate rollbacks.
  const nav = createHistoryNavigation(router as unknown as Router, {
    getTopLayer: () => layer.value,
    closeTopLayerForBack: async () => {
      closeCount++;
      layer.value = null;
      return "handled";
    }
  }, confirmation, () => {
    if (!confirmation.value) return false;
    confirmation.value = false;
    return true;
  });

  return {
    nav,
    layer,
    confirmation,
    requested,
    before,
    after,
    errors,
    get closeCount() {
      return closeCount;
    },
    pop: (delta: number) => {
      index += delta;
      nav.onPopState();
    },
    commit: () => {
      route.value = { fullPath: history.location };
      after.forEach((fn) => fn());
    },
    reject: () => after.forEach((fn) => fn()),
    push: (path: string) => {
      paths.splice(index + 1, paths.length, path);
      index++;
      route.value = { fullPath: path };
      after.forEach((fn) => fn());
    },
    replace: (path: string) => {
      paths[index] = path;
      route.value = { fullPath: path };
      after.forEach((fn) => fn());
    }
  };
}

test("initial entry disables both directions", async () => {
  const { nav, requested } = setup(["/"]);
  expect(nav.canGoBack.value).toBe(false);
  expect(nav.canGoForward.value).toBe(false);
  await nav.back();
  nav.forward();
  expect(requested).toEqual([]);
});

test("updates Back and Forward only after navigation settles and rejects repeated presses", async () => {
  const h = setup();
  await h.nav.back();
  await h.nav.back();
  expect(h.requested).toEqual([-1]);
  expect(h.nav.canGoBack.value).toBe(false);
  expect(h.nav.backAvailable.value).toBe(true);
  h.pop(-1);
  expect(h.nav.canGoForward.value).toBe(false);
  expect(h.nav.backAvailable.value).toBe(true);
  h.commit();
  expect(h.nav.canGoBack.value).toBe(false);
  expect(h.nav.backAvailable.value).toBe(false);
  expect(h.nav.canGoForward.value).toBe(true);
  h.nav.forward();
  h.nav.forward();
  expect(h.requested).toEqual([-1, 1]);
  h.pop(1);
  h.commit();
  expect(h.nav.canGoBack.value).toBe(true);
  expect(h.nav.canGoForward.value).toBe(false);
});

test("route changes keep arrow availability stable while blocking history input", async () => {
  const h = setup(["/", "/accounts", "/institutions"], 1);
  h.before.forEach((guard: () => void) => guard());
  expect(h.nav.backAvailable.value).toBe(true);
  expect(h.nav.forwardAvailable.value).toBe(true);
  expect(h.nav.canGoBack.value).toBe(false);
  expect(h.nav.canGoForward.value).toBe(false);
  await h.nav.back();
  h.nav.forward();
  expect(h.requested).toEqual([]);
  h.push("/settings");
  expect(h.nav.backAvailable.value).toBe(true);
  expect(h.nav.forwardAvailable.value).toBe(false);
  expect(h.nav.canGoBack.value).toBe(true);
});

test("new navigation truncates Forward, while replace preserves it", () => {
  const h = setup(["/", "/accounts", "/institutions"], 1);
  h.replace("/accounts?label=2");
  expect(h.nav.canGoBack.value).toBe(true);
  expect(h.nav.canGoForward.value).toBe(true);
  h.push("/settings");
  expect(h.nav.canGoForward.value).toBe(false);
});

test("cancelled history navigation stays disabled until the router rollback", async () => {
  const h = setup();
  await h.nav.back();
  h.pop(-1);
  h.reject();
  expect(h.nav.canGoForward.value).toBe(false);
  expect(h.nav.canGoBack.value).toBe(false);
  h.pop(1);
  expect(h.nav.canGoForward.value).toBe(false);
  expect(h.nav.canGoBack.value).toBe(true);
});

test("closes an open layer on Back even at the first history entry", async () => {
  const h = setup(["/"]);
  h.layer.value = { open: true, close() {} };
  expect(h.nav.canGoBack.value).toBe(true);
  await h.nav.back();
  expect(h.closeCount).toBe(1);
  expect(h.requested).toEqual([]);
  expect(h.nav.canGoBack.value).toBe(false);
});

test("pending layers block Back and all open layers block Forward", async () => {
  const h = setup(["/", "/accounts", "/institutions"], 1);
  const pending = ref(true);
  h.layer.value = { open: true, pending, close() {} };
  await h.nav.back();
  h.nav.forward();
  expect(h.nav.canGoBack.value).toBe(false);
  expect(h.nav.canGoForward.value).toBe(false);
  expect(h.closeCount).toBe(0);
  expect(h.requested).toEqual([]);
  pending.value = false;
  expect(h.nav.canGoBack.value).toBe(true);
  expect(h.nav.canGoForward.value).toBe(false);
});

test("cancels the active discard confirmation on Back without navigating", async () => {
  const h = setup();
  await h.nav.back();
  h.pop(-1);
  h.confirmation.value = true;
  expect(h.nav.canGoBack.value).toBe(true);
  expect(h.nav.canGoForward.value).toBe(false);
  await h.nav.back();
  expect(h.confirmation.value).toBe(false);
  expect(h.requested).toEqual([-1]);
});

test("disposal removes every registered router hook", () => {
  const h = setup();
  h.nav.dispose();
  expect(h.before.size + h.after.size + h.errors.size).toBe(0);
});
