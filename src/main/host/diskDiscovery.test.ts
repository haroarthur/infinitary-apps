import { EventEmitter } from "node:events";
import type { PathReading } from "@core/placed/diskVolumes";
import { afterEach, expect, it, vi } from "vitest";

/**
 * The disk reader's helper answers and ends itself, so the main thread never
 * calls Electron's waiting `kill()` on it: on a Mac each such call held the
 * main thread until the helper had exited, stalling the 2-second beat. The
 * stand-in is Electron's utility process as the app sees it: "spawn", then
 * the helper's message, then its exit, in that order.
 */

class Helper extends EventEmitter {
  pid: number | undefined = 48_213;
  readonly kill = vi.fn(() => true);
  answer?: PathReading;
  postMessage(path: unknown): void {
    if (this.answer === undefined || typeof path !== "string") return;
    setImmediate(() => {
      this.emit("message", this.answer);
      this.emit("exit", 0);
    });
  }
}

let helper: Helper;

vi.mock("electron", () => ({
  utilityProcess: {
    fork: () => {
      setImmediate(() => helper.emit("spawn"));
      return helper;
    },
  },
}));

const { diskDiscovery } = await import("./diskDiscovery");

const READING: PathReading = {
  device: 16_777_233n,
  freeBytes: 211_644_317_696,
  totalBytes: 994_662_584_320,
  mountIdentity: "5f1c0b9e3d7a4e2f8c6b1a0d9e8f7c6b5a4d3e2f1c0b9a8e7d6c5b4a3f2e1d0c",
  volumeIdentity: "9c2e4f6a8b0d1e3f5a7c9e1b3d5f7a9c0e2b4d6f8a1c3e5b7d9f0a2c4e6b8d1f",
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("reads a helper's answer when it exits by itself, without killing it", async () => {
  helper = new Helper();
  helper.answer = READING;

  await expect(diskDiscovery("diskVolumeProcess.js")("/Users/someone/work")).resolves.toEqual(
    READING,
  );
  expect(helper.kill).not.toHaveBeenCalled();
});

it("reads a missing folder's null answer the same way", async () => {
  helper = new Helper();
  helper.answer = null;

  await expect(diskDiscovery("diskVolumeProcess.js")("/Volumes/gone")).resolves.toBeNull();
  expect(helper.kill).not.toHaveBeenCalled();
});

it("signals a helper still silent after 2 seconds without waiting on it, and reads nothing", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  helper = new Helper();
  const signalled: [number, string | number | undefined][] = [];
  vi.spyOn(process, "kill").mockImplementation((pid, signal) => {
    signalled.push([pid, signal]);
    setImmediate(() => helper.emit("exit", null));
    return true;
  });

  const reading = diskDiscovery("diskVolumeProcess.js")("/Volumes/hung");
  await new Promise((resolve) => setImmediate(resolve));
  vi.advanceTimersByTime(1_999);
  expect(signalled).toEqual([]);
  vi.advanceTimersByTime(1);

  expect(signalled).toEqual([[48_213, "SIGKILL"]]);
  await expect(reading).resolves.toBeUndefined();
  expect(helper.kill).not.toHaveBeenCalled();
});
