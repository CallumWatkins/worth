import { computePosition, flip, offset, shift, size } from "@floating-ui/core";
import { expect, test, vi } from "vitest";
import { createApp, shallowRef } from "vue";
import { appViewportKey, useAppPopupContent } from "~/composables/useAppPopupContent";

test("an upward menu fits below the title bar in a minimum-height window", async () => {
  const windowBounds = { x: 0, y: 0, width: 850, height: 300 };
  const viewport = shallowRef(document.createElement("main"));
  vi.spyOn(viewport.value, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 32, 850, 268));
  const app = createApp({});
  app.provide(appViewportKey, viewport);
  const content = app.runWithContext(() => useAppPopupContent({ align: "end" }));

  const positionMenu = async (boundary: unknown) => {
    let height = 220;
    const collisions = { boundary, padding: 8, altBoundary: Boolean(boundary) };
    const result = await computePosition({}, {}, {
      placement: content.value.align === "end" ? "bottom-end" : "bottom",
      strategy: "fixed",
      platform: {
        getElementRects: () => ({
          reference: { x: 100, y: 250, width: 150, height: 32 },
          floating: { x: 0, y: 0, width: 150, height }
        }),
        getClippingRect: ({ boundary }) => boundary instanceof HTMLElement ? boundary.getBoundingClientRect() : windowBounds,
        getDimensions: () => ({ width: 150, height })
      },
      // Reka's positioning order, including Nuxt UI's available-height limit.
      middleware: [
        offset(8),
        shift(collisions),
        flip(collisions),
        size({ ...collisions, apply: ({ availableHeight }) => {
          height = Math.min(220, availableHeight);
        } })
      ]
    });
    return { ...result, height };
  };

  const before = await positionMenu(undefined);
  expect(before.y, "whole-window collisions reproduce the clipped menu").toBe(22);
  const after = await positionMenu(content.value.collisionBoundary);
  expect(after.placement).toBe("top-end");
  expect(after.y).toBe(40);
  expect(after.height).toBe(202);
  expect(after.y + after.height).toBeLessThanOrEqual(300);

  // Shell replacement after a fatal error must update existing reactive content props.
  viewport.value = document.createElement("main");
  vi.spyOn(viewport.value, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 40, 850, 260));
  const remounted = await positionMenu(content.value.collisionBoundary);
  expect(remounted.y).toBe(48);
});
