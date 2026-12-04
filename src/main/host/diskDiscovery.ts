import { hostEnv } from "@core/hostEnv";
import type { DiskDiscovery, PathReading } from "@core/placed/diskVolumes";
import { utilityProcess } from "electron";

const DISCOVERY_TIME_LIMIT_MS = 2_000;

/**
 * Proves a folder in a utility process (src/core/placed/diskVolumeProcess.ts),
 * which answers and ends itself. The main thread never calls
 * `probe.kill()`: on a Mac, Electron's kill waits for the child's exit on the
 * calling thread, up to 2 seconds, and the resource feed starts these every
 * 2 seconds.
 */
export function diskDiscovery(entry: string): DiskDiscovery {
  return (path) =>
    new Promise((resolve) => {
      const probe = utilityProcess.fork(entry, [], {
        // i18n-exempt: System process name, not app interface text.
        serviceName: "Infinitary Disk Discovery",
        stdio: "ignore",
        env: hostEnv(),
      });
      let reading: PathReading;
      let expired = false;
      const timer = setTimeout(() => {
        expired = true;
        // A helper stuck on a hung volume: signal it and let "exit" report it.
        if (probe.pid !== undefined) {
          try {
            process.kill(probe.pid, "SIGKILL");
          } catch {
            // Already gone; its "exit" is on the way.
          }
        }
      }, DISCOVERY_TIME_LIMIT_MS);
      timer.unref();
      probe.once("message", (result: PathReading) => {
        reading = result;
      });
      // A slot is not reusable until the old process has actually exited.
      probe.once("exit", () => {
        clearTimeout(timer);
        resolve(expired ? undefined : reading);
      });
      probe.once("spawn", () => probe.postMessage(path));
    });
}
