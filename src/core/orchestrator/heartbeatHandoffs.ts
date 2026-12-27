import type { InboxStore } from "../storage/inboxStore";
import {
  dueClocks,
  rowDue,
  type StandingRow,
  type StandingWorkHost,
  standingInventory,
  standingSince,
} from "./standingWork";
import { standingWorkText } from "./standingWorkText";

export type HandoffHost = StandingWorkHost & {
  inbox: Pick<InboxStore, "inspectionAt" | "noteInspection">;
};

/** At most this many rows on one beat; the rest stay due and are counted. */
export const STANDING_ROW_CAP = 12;

/**
 * The rows due now. A look is saved as it is shown and orders the next page only: every beat
 * reads the clocks and the ends again, so a turn that never finished loses nothing.
 */
export function heartbeatInventory(host: HandoffHost, now: number) {
  const { tasks, inbox } = host;
  return tasks.readProjection(() => {
    const work = standingInventory(host, now);
    const lookedAt = (id: string) => inbox.inspectionAt(id);
    const due = work.rows.filter((row) => rowDue(row, now, lookedAt));
    const { page, more } = duePage(due.map((row) => ({ row, last: lookedAt(row.id) })));
    const shown = page.map(({ row, last }) => {
      // The clocks that owe a look come first, so a long shared row works through its tasks.
      const owed = new Set(dueClocks(row, now, lookedAt).map(({ task }) => task.id));
      const behind = [...row.behind].sort(
        (a, b) =>
          Number(owed.has(b.task.id)) - Number(owed.has(a.task.id)) || a.step.at - b.step.at,
      );
      return { row, last, behind: behind.slice(0, STANDING_ROW_CAP) };
    });
    return {
      due: page.length > 0,
      text: () => tasks.readProjection(() => standingWorkText(host, work, shown, more, now)),
      seen: () => {
        for (const { row, behind } of shown) {
          inbox.noteInspection(row.id, now);
          const named = new Set([row.id, ...behind.map(({ task }) => task.id)]);
          for (const { task } of row.clocks)
            if (task.id !== row.id && named.has(task.id)) inbox.noteInspection(task.id, now);
        }
      },
    };
  });
}

/** The rows longest without a look first, then those that hold up the most. */
export function duePage(
  due: { row: StandingRow; last: number | undefined }[],
  cap = STANDING_ROW_CAP,
) {
  const ordered = [...due].sort(
    (a, b) =>
      (a.last ?? standingSince(a.row)) - (b.last ?? standingSince(b.row)) ||
      Number(b.row.asks.size > 0) - Number(a.row.asks.size > 0) ||
      b.row.behind.length - a.row.behind.length ||
      standingSince(a.row) - standingSince(b.row) ||
      a.row.id.localeCompare(b.row.id),
  );
  return { page: ordered.slice(0, cap), more: Math.max(0, ordered.length - cap) };
}
