import { expect, it } from "vitest";
import { seedTask } from "../tasks/seedTask";
import { duePage } from "./heartbeatHandoffs";
import { fixture } from "./standingWork.fixture";
import { FIRST_LOOK_MS } from "./standstill";

// The approved Heartbeat plan requires fair rotation even when a high-impact row stays unresolved.
it("serves every due row before repeating one across all three-row arrival orders and page sizes", () => {
  const f = fixture();
  for (const id of ["failed-starts", "batch-family", "review-notice"])
    seedTask(f.tasks, { id, title: id, status: "idle" });
  for (const id of ["a", "b"])
    seedTask(f.tasks, { id, title: id, status: "idle", blockedBy: ["batch-family"] });
  f.at(FIRST_LOOK_MS);
  const rows = f.read().rows;
  rows.find((row) => row.id === "failed-starts")!.asks.add("request");
  expect(rows.map((row) => [row.id, row.behind.length]).sort()).toEqual([
    ["batch-family", 2],
    ["failed-starts", 0],
    ["review-notice", 0],
  ]);
  for (const first of rows)
    for (const second of rows.filter((row) => row !== first)) {
      const third = rows.find((row) => row !== first && row !== second)!;
      for (const cap of [1, 2, 3]) {
        const arrivals = [first, second, third].map((row) => ({
          row,
          last: undefined as number | undefined,
        }));
        const observed = new Set<string>();
        for (let step = 0; observed.size < 3 && step < 3; step++) {
          const now = f.now() + (step + 1) * FIRST_LOOK_MS;
          const remaining = 3 - observed.size;
          const { page, more } = duePage(arrivals, cap);
          expect(page).toHaveLength(cap);
          expect(more).toBe(3 - cap);
          for (const { row } of page.slice(0, Math.min(remaining, cap)))
            expect(observed.has(row.id)).toBe(false);
          for (const served of page) {
            observed.add(served.row.id);
            served.last = now;
          }
        }
        expect(observed.size).toBe(3);
      }
    }
});
