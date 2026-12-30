/**
 * What one automation run keeps when a turn ends (docs/automation.md, "Deliveries").
 * Closing words are the found line only for one run and no message. Otherwise
 * the line is built here, so an answer to a message is not copied onto every run.
 */

/** A line History can show when closing words are not this run's, built from its own tasks and cards. */
export function foundFromWork(
  tasks: readonly string[],
  cards: readonly string[],
  words?: (kind: "task" | "card", id: string) => string | undefined,
): string | undefined {
  const label = (kind: "task" | "card", id: string) => (words?.(kind, id) ?? id).trim();
  const lines = [
    ...tasks.map((id) => label("task", id)),
    ...cards.map((id) => label("card", id)),
  ].filter((line) => line.length > 0);
  return lines.length > 0 ? lines.join("\n") : undefined;
}

/** Cards this run's own work raised: one noted while answering it, or one filed on a task it led to. */
export function cardsOfRun(
  noted: readonly string[],
  tasks: readonly string[],
  shown: readonly string[],
  cardTask?: (cardId: string) => string | undefined,
): string[] {
  const onTasks = shown.filter((cardId) => {
    const taskId = cardTask?.(cardId);
    return taskId !== undefined && tasks.includes(taskId);
  });
  return [...new Set([...noted, ...onTasks])];
}

/** The found line this run keeps: closing words only for one run and no message, else the built line. */
export function foundLine(
  sole: boolean,
  said: string | undefined,
  tasks: readonly string[],
  cards: readonly string[],
  words?: (kind: "task" | "card", id: string) => string | undefined,
): string | undefined {
  const built = foundFromWork(tasks, cards, words);
  return sole ? said || built : built;
}
