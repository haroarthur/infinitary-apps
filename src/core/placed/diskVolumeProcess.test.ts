import { tmpdir } from "node:os";
import { afterEach, expect, it, vi } from "vitest";

/**
 * The disk reader's helper posts its reading and then ends itself, so its
 * parent never kills it (INA-25, src/main/host/diskDiscovery.ts). The
 * stand-in is Electron's parent port; the volume read is real.
 */

type Port = { listener?: (message: { data: unknown }) => void; posted: unknown[] };

afterEach(() => {
  delete (process as { parentPort?: unknown }).parentPort;
  vi.restoreAllMocks();
  vi.resetModules();
});

async function helperAnswering(path: unknown): Promise<string[]> {
  const port: Port = { posted: [] };
  const steps: string[] = [];
  (process as { parentPort?: unknown }).parentPort = {
    once: (_event: "message", listener: Port["listener"]) => {
      port.listener = listener;
    },
    postMessage: (message: unknown) => {
      port.posted.push(message);
      steps.push(
        message && typeof message === "object" && "freeBytes" in message
          ? "posted reading"
          : `posted ${message}`,
      );
    },
  };
  const exited = new Promise<void>((resolve) => {
    vi.spyOn(process, "exit").mockImplementation((code) => {
      steps.push(`exit ${code}`);
      resolve();
      return undefined as never;
    });
  });
  await import("./diskVolumeProcess");
  port.listener?.({ data: path });
  await exited;
  return steps;
}

it("posts a real folder's reading, then exits", async () => {
  expect(await helperAnswering(tmpdir())).toEqual(["posted reading", "exit 0"]);
});

it("answers a missing folder with null, then exits", async () => {
  expect(await helperAnswering(`${tmpdir()}/no-such-folder-${process.pid}`)).toEqual([
    "posted null",
    "exit 0",
  ]);
});

it("answers a malformed request with nothing, then exits", async () => {
  expect(await helperAnswering(42)).toEqual(["posted undefined", "exit 0"]);
});
