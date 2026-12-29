import { randomBytes } from "node:crypto";
import { fenced } from "@shared/outsideData";
import {
  ForgeAllowanceSpent,
  ForgeMovedError,
  isEmptyCommentedShell,
  isOwnMarker,
} from "../../forge";
import type { IntegrationEventItem, IntegrationEventSpec, IntegrationLook } from "../binding";
import {
  every,
  type GithubLookRead,
  instant,
  type MovedRepositories,
  movedTo,
  REPOSITORY,
} from "./githubRuns";

/**
 * GitHub's comment event (docs/integrations.md, "GitHub's events"): a
 * comment on a thread the signed-in person takes part in, read on the
 * app's tick through that sign-in. A pull request's question can arrive as
 * a conversation comment, a review's own words or a comment on a line, so
 * one updated thread is read at all three. Each item is one comment by its
 * id. What to do about it is the rule's own words.
 */

export const COMMENT_RECEIVED = "comment_received";

// i18n-exempt: the agents' names for the filters; Settings shows the catalog's words
const FILTERS = [
  {
    name: "repository",
    label: "Repository (owner/name, empty for every thread you take part in)",
  },
  { name: "include_own", label: "Include your own comments", defaultValue: "false" },
] as const;

export const GITHUB_COMMENT_EVENTS: readonly IntegrationEventSpec[] = [
  {
    name: COMMENT_RECEIVED,
    // i18n-exempt: the agents' name for the event; Settings shows the catalog's words
    label: "A comment arrives",
    // i18n-exempt: the agents' description of the event; Settings shows the catalog's words
    description:
      "A comment arrives on an issue or pull request the signed-in person takes part in: told once per comment. Leave repository empty for every such thread, or name one as owner/name. include_own is false by default, which leaves out comments by that sign-in and comments the app itself sent; true tells those too. A pull request is read at its conversation, its review summaries and its line comments, so a later bot comment cannot hide an earlier one. An empty COMMENTED review is left out. The summary carries the repository, whether it is an issue or a pull request, its number, title, author, time, page and a short excerpt. Only a comment after the rule starts listening is told.",
    every: 1,
    filters: FILTERS,
    checkFilter: (filter) => {
      const repository = filter?.repository?.trim() ?? "";
      if (repository && !REPOSITORY.test(repository))
        // i18n-exempt: a refusal served to the agent saving the rule, which reads English
        return "Name the repository as owner/name, or leave it empty to listen to every thread you take part in.";
      const own = filter?.include_own?.trim() ?? "";
      if (own && own !== "true" && own !== "false")
        // i18n-exempt: a refusal served to the agent saving the rule, which reads English
        return `include_own is true or false; "${own}" is neither.`;
      return undefined;
    },
  },
];

type Notification = {
  updated_at?: string;
  repository?: { full_name?: string };
  subject?: {
    title?: string;
    url?: string | null;
    latest_comment_url?: string | null;
    type?: string;
  };
};

type CommentRow = {
  id?: number;
  user?: { login?: string } | null;
  body?: string | null;
  html_url?: string;
  created_at?: string;
  updated_at?: string;
  submitted_at?: string;
  state?: string;
};

type Place = { since: string; seen: string[] };

type Found = { id: string; at: string; item?: IntegrationEventItem };

const EXCERPT = 180;
const FENCE = "github-comment";

/**
 * GitHub's `since` is exclusive, and two comments in one second share a
 * timestamp. The cursor keeps that second and the ids already told there,
 * so a later comment in the same second is still read, and a bot comment
 * cannot move the cursor past one that arrived first.
 */
function placeOf(cursor: string | null, now: number): IntegrationLook | Place {
  if (cursor === null) return { cursor: cursorOf(instant(now), []), items: [] };
  try {
    const parsed = JSON.parse(cursor) as { since?: unknown; seen?: unknown };
    if (typeof parsed.since === "string" && !Number.isNaN(Date.parse(parsed.since))) {
      const seen = Array.isArray(parsed.seen)
        ? parsed.seen.filter((id): id is string => typeof id === "string")
        : [];
      return { since: instant(Date.parse(parsed.since)), seen };
    }
  } catch {
    // A cursor this event did not write starts again from now.
  }
  return { cursor: cursorOf(instant(now), []), items: [], resynced: true };
}

const cursorOf = (since: string, seen: readonly string[]) =>
  JSON.stringify({ since, seen: [...seen].sort() });

function askedSince(since: string): string {
  return instant(Date.parse(since) - 1000);
}

function atOf(value: string | undefined): string | undefined {
  if (!value || Number.isNaN(Date.parse(value))) return undefined;
  return instant(Date.parse(value));
}

function fresh(at: string, id: string, place: Place): boolean {
  if (place.seen.includes(id)) return false;
  return at > place.since || at === place.since;
}

function threadOf(
  subject: Notification["subject"],
): { kind: "issue" | "pull"; number: number } | undefined {
  const url = subject?.url?.split("?")[0] ?? "";
  const match = url.match(/\/(?:issues|pulls)\/(\d+)$/);
  if (!match || !subject) return undefined;
  const number = Number(match[1]);
  if (!Number.isInteger(number)) return undefined;
  const pull = subject.type === "PullRequest" || /\/pulls\/\d+$/.test(url);
  if (subject.type !== "Issue" && subject.type !== "PullRequest" && !pull) return undefined;
  return { kind: pull ? "pull" : "issue", number };
}

function ownComment(row: CommentRow, viewer: string, includeOwn: boolean): boolean {
  if (includeOwn) return false;
  const login = row.user?.login ?? "";
  return (viewer !== "" && login.toLowerCase() === viewer.toLowerCase()) || isOwnMarker(row.body);
}

function excerpt(body: string | null | undefined): string {
  const line = (body ?? "").replace(/\s+/g, " ").trim();
  return line.length <= EXCERPT ? line : `${line.slice(0, EXCERPT - 1)}…`;
}

function outside(words: string, at: number): string {
  return fenced(words, { label: FENCE, value: randomBytes(8).toString("hex"), at });
}

function itemOf(
  kind: "comment" | "review" | "line",
  row: CommentRow,
  repository: string,
  thread: { kind: "issue" | "pull"; number: number },
  title: string,
  at: string,
  now: number,
): IntegrationEventItem | undefined {
  if (typeof row.id !== "number") return undefined;
  // i18n-exempt: the event's summary, read by the first mate in English
  const where = thread.kind === "pull" ? "pull request" : "issue";
  const page =
    row.html_url ??
    `https://github.com/${repository}/${thread.kind === "pull" ? "pull" : "issues"}/${thread.number}`;
  const who = row.user?.login || "someone";
  // i18n-exempt: the event's summary, read by the first mate in English
  return {
    id: `${kind}:${row.id}`,
    summary: [
      `${kind} ${row.id} by ${who} on ${where} ${repository}#${thread.number} at ${at} ${page}`,
      `title ${outside(title, now)}`,
      `excerpt ${outside(excerpt(row.body), now)}`,
    ].join(" "),
  };
}

async function listed(read: GithubLookRead, path: string): Promise<CommentRow[]> {
  return every(read, path, (body) => (Array.isArray(body) ? (body as CommentRow[]) : undefined));
}

async function notifications(
  read: GithubLookRead,
  repository: string | undefined,
  since: string,
  moved: MovedRepositories,
): Promise<Notification[]> {
  const query = new URLSearchParams({
    participating: "true",
    all: "true",
    since,
    per_page: "50",
  });
  const pathFor = (name: string | undefined) =>
    `${name ? `/repos/${name}` : ""}/notifications?${query}`;
  const readAt = (name: string | undefined) =>
    every(read, pathFor(name), (body) =>
      Array.isArray(body) ? (body as Notification[]) : undefined,
    );
  if (!repository) return readAt(undefined);
  const current = moved.get(repository.toLowerCase()) ?? repository;
  try {
    return await readAt(current);
  } catch (error) {
    const next = error instanceof ForgeMovedError ? await movedTo(read, error.path) : undefined;
    if (!next || next.toLowerCase() === current.toLowerCase()) throw error;
    moved.set(repository.toLowerCase(), next);
    return readAt(next);
  }
}

/**
 * Look for comments since the cursor. A first look finds its place at now.
 * Each later look lists participating threads updated since then, then reads
 * each thread's new conversation comments, review summaries and line comments.
 */
export async function lookForComments(
  read: GithubLookRead,
  cursor: string | null,
  filter: Record<string, string> | undefined,
  now: number,
  viewer: string,
  moved: MovedRepositories = new Map(),
): Promise<IntegrationLook> {
  const named = filter?.repository?.trim() ?? "";
  if (named && !REPOSITORY.test(named)) {
    // i18n-exempt: a refusal served to the agent saving the rule, which reads English
    throw new Error(
      "Name the repository as owner/name, or leave it empty to listen to every thread you take part in.",
    );
  }
  const includeOwn = filter?.include_own?.trim() === "true";
  const placed = placeOf(cursor, now);
  if ("cursor" in placed) return placed;
  const threads = await notifications(read, named || undefined, askedSince(placed.since), moved);
  const found: Found[] = [];
  const observed: { id: string; at: string }[] = [];
  let blocked = false;
  for (const notice of threads) {
    const updated = atOf(notice.updated_at);
    const repository = notice.repository?.full_name;
    const thread = threadOf(notice.subject);
    if (
      !updated ||
      updated < placed.since ||
      !repository ||
      !REPOSITORY.test(repository) ||
      !thread
    )
      continue;
    const since = encodeURIComponent(askedSince(placed.since));
    let comments: CommentRow[];
    let lines: CommentRow[];
    let reviews: CommentRow[];
    try {
      comments = await listed(
        read,
        `/repos/${repository}/issues/${thread.number}/comments?since=${since}&per_page=100`,
      );
      lines =
        thread.kind === "pull"
          ? await listed(
              read,
              `/repos/${repository}/pulls/${thread.number}/comments?since=${since}&per_page=100`,
            )
          : [];
      reviews =
        thread.kind === "pull"
          ? (
              await listed(read, `/repos/${repository}/pulls/${thread.number}/reviews?per_page=100`)
            ).filter((row) => row.state !== "PENDING" && !isEmptyCommentedShell(row))
          : [];
    } catch (error) {
      // A rate-limit wait holds every look. Any other miss stays on this thread:
      // the others are still told, and the cursor does not move past it.
      if (error instanceof ForgeAllowanceSpent) throw error;
      blocked = true;
      continue;
    }
    const rows = [
      ...comments.map((row) => ({
        kind: "comment" as const,
        row,
        at: atOf(row.created_at),
      })),
      ...lines.map((row) => ({
        kind: "line" as const,
        row,
        at: atOf(row.created_at),
      })),
      ...reviews.map((row) => ({
        kind: "review" as const,
        row,
        at: atOf(row.submitted_at),
      })),
    ];
    for (const row of rows) {
      const id = typeof row.row.id === "number" ? `${row.kind}:${row.row.id}` : undefined;
      if (!row.at || !id) continue;
      observed.push({ id, at: row.at });
      if (!fresh(row.at, id, placed)) continue;
      const item = ownComment(row.row, viewer, includeOwn)
        ? undefined
        : itemOf(row.kind, row.row, repository, thread, notice.subject?.title ?? "", row.at, now);
      found.push({ id, at: row.at, ...(item ? { item } : {}) });
    }
  }
  const items = found.flatMap((row) => (row.item ? [row.item] : []));
  if (blocked) {
    // Ids told while the cursor stays include ones later than `since`, so the
    // next look does not tell them again and still retries the missed thread.
    const seen = [...new Set([...placed.seen, ...found.map((row) => row.id)])];
    return { cursor: cursorOf(placed.since, seen), items };
  }
  const newest = observed
    .map((row) => row.at)
    .sort()
    .at(-1);
  if (!newest || newest < placed.since)
    return { cursor: cursorOf(placed.since, placed.seen), items };
  const atNewest = observed.filter((row) => row.at === newest).map((row) => row.id);
  const unread = placed.seen.filter((id) => !observed.some((row) => row.id === id));
  const seen = newest === placed.since ? [...placed.seen, ...atNewest] : [...atNewest, ...unread];
  return { cursor: cursorOf(newest, seen), items };
}
