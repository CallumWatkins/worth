import type { WindowSnapBounds } from "~/utils/window-snap";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { trackWindowSnapButton } from "~/utils/window-snap";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup() {
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("devicePixelRatio", 1);

  const button = document.createElement("button");
  document.body.append(button);
  const rect = new DOMRect(1200, 0, 46, 32);
  const visibility = vi.spyOn(button, "checkVisibility").mockReturnValue(true);
  vi.spyOn(button, "getBoundingClientRect").mockReturnValue(rect);
  const updates: (WindowSnapBounds | null)[] = [];
  const stop = trackWindowSnapButton(button, (bounds) => updates.push(bounds));
  onTestFinished(() => button.remove());

  return {
    button,
    rect,
    visibility,
    updates,
    stop,
    frames,
    tick: () => {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((callback) => callback(0));
    }
  };
}

test("only changes in physical bounds reach the native window", () => {
  const { tick, rect, updates } = setup();
  tick();
  expect(updates).toEqual([{ x: 1200, y: 0, width: 46, height: 32 }]);
  rect.x += 100;
  tick();
  expect(updates.at(-1)).toEqual({ x: 1300, y: 0, width: 46, height: 32 });
});

test("updates physical pixel bounds after a DPI or WebView zoom change", () => {
  const { tick, updates } = setup();
  vi.stubGlobal("devicePixelRatio", 1.5);
  tick();
  expect(updates.at(-1)).toEqual({ x: 1800, y: 0, width: 69, height: 48 });
});

test.each(["hidden", "disabled", "disconnected"])("a %s button loses its snap target until restored", (state) => {
  const { button, visibility, tick, updates } = setup();

  if (state === "hidden") visibility.mockReturnValue(false);
  if (state === "disabled") button.disabled = true;
  if (state === "disconnected") button.remove();
  tick();
  expect(updates.at(-1)).toBeNull();

  visibility.mockReturnValue(true);
  button.disabled = false;
  document.body.append(button);
  tick();
  expect(updates.at(-1)).toEqual({ x: 1200, y: 0, width: 46, height: 32 });
});

test("zero-sized buttons never create a one-pixel target", () => {
  const { rect, tick, updates } = setup();
  rect.width = 0;
  tick();
  expect(updates.at(-1)).toBeNull();
});

test("unmount removes the target and prevents queued frames from recreating it", () => {
  const { frames, stop, updates } = setup();
  const [queued] = frames.values();
  stop();
  expect(frames.size).toBe(0);
  queued!(0);
  expect(updates).toEqual([{ x: 1200, y: 0, width: 46, height: 32 }, null]);
});
