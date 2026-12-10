import { describe, it, expect, vi } from "vitest";
import { createWakeLockController } from "./useWakeLock";

describe("createWakeLockController", () => {
  it("reporta supported=false y no falla cuando navigator.wakeLock no existe", () => {
    const onActiveChange = vi.fn();
    const ctrl = createWakeLockController({ nav: {}, doc: {}, onActiveChange });
    expect(ctrl.supported).toBe(false);
    const stop = ctrl.start();
    expect(onActiveChange).toHaveBeenCalledWith(false);
    stop();
  });

  it("solicita wakeLock al iniciar y lo libera al detener", async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const sentinel = { release, addEventListener: vi.fn() };
    const request = vi.fn().mockResolvedValue(sentinel);
    const listeners = {};
    const doc = {
      visibilityState: "visible",
      addEventListener: vi.fn((ev, cb) => {
        listeners[ev] = cb;
      }),
      removeEventListener: vi.fn(),
    };
    const onActiveChange = vi.fn();

    const ctrl = createWakeLockController({
      nav: { wakeLock: { request } },
      doc,
      onActiveChange,
    });
    expect(ctrl.supported).toBe(true);

    const stop = ctrl.start();
    await Promise.resolve();
    expect(request).toHaveBeenCalledWith("screen");
    expect(onActiveChange).toHaveBeenLastCalledWith(true);

    await stop();
    expect(doc.removeEventListener).toHaveBeenCalledWith(
      "visibilitychange",
      listeners.visibilitychange,
    );
    expect(release).toHaveBeenCalledTimes(1);
    expect(onActiveChange).toHaveBeenLastCalledWith(false);
  });

  it("re-adquiere wakeLock cuando la pestaña vuelve a estar visible", async () => {
    let releaseHandler;
    const sentinel = {
      release: vi.fn().mockResolvedValue(undefined),
      addEventListener: vi.fn((ev, cb) => {
        if (ev === "release") releaseHandler = cb;
      }),
    };
    const request = vi.fn().mockResolvedValue(sentinel);
    const listeners = {};
    const doc = {
      visibilityState: "visible",
      addEventListener: vi.fn((ev, cb) => {
        listeners[ev] = cb;
      }),
      removeEventListener: vi.fn(),
    };
    const onActiveChange = vi.fn();

    const ctrl = createWakeLockController({
      nav: { wakeLock: { request } },
      doc,
      onActiveChange,
    });

    const stop = ctrl.start();
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(1);

    releaseHandler?.();
    expect(onActiveChange).toHaveBeenLastCalledWith(false);

    listeners.visibilitychange?.();
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(2);

    await stop();
  });

  it("evita fugas ante llamadas concurrentes a requestLock", async () => {
    let resolver;
    const sentinel = {
      release: vi.fn().mockResolvedValue(undefined),
      addEventListener: vi.fn(),
    };
    const request = vi.fn().mockImplementation(
      () =>
        new Promise((res) => {
          resolver = res;
        }),
    );
    const ctrl = createWakeLockController({
      nav: { wakeLock: { request } },
      doc: { visibilityState: "visible", addEventListener: vi.fn(), removeEventListener: vi.fn() },
      onActiveChange: vi.fn(),
    });

    const p1 = ctrl.requestLock();
    const p2 = ctrl.requestLock();
    expect(request).toHaveBeenCalledTimes(1);
    resolver(sentinel);
    await expect(Promise.all([p1, p2])).resolves.toEqual([true, true]);
  });
});
