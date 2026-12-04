import { Worker } from "node:worker_threads";
import { hostEnv } from "../hostEnv";
import { READ_VOLUME } from "./diskVolumeProbe";

const port = (
  process as typeof process & {
    parentPort?: {
      once: (event: "message", receive: (message: { data: unknown }) => void) => void;
      postMessage: (message: unknown) => void;
    };
  }
).parentPort;

// The helper ends itself so its parent never has to kill it
// (src/main/host/diskDiscovery.ts). Electron delivers a message posted before
// exit ahead of the exit itself, so the parent still reads the answer.
function answer(reading: unknown): void {
  port?.postMessage(reading);
  process.exit(0);
}

port?.once("message", ({ data }) => {
  if (typeof data !== "string") return answer(undefined);
  const worker = new Worker(READ_VOLUME, { eval: true, workerData: data, env: hostEnv() });
  worker.once("message", answer);
  worker.once("error", () => answer(undefined));
});
