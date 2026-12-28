import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { MergeReview } from "@shared/mergeReview";
import { describe, expect, it, vi } from "vitest";
import { stub } from "../../../tests/helpers/githubForgeStub";
import { noSurfaceProof } from "../../../tests/helpers/liveValidation";
import { insertTask, setup } from "../../../tests/helpers/prCiHarness";
import { original, saved, storyFixture } from "../../../tests/helpers/savedStory";
import { seedDelivery } from "../../../tests/helpers/taskDelivery";
import { NO_MISTAKES_ATTESTATION_PREFIX, NO_MISTAKES_SIGNATURE } from "../forge";
import { stageChangePresentation } from "../pi/changePresentation";
import { createChangeDelivery } from "./changeDelivery";

vi.setConfig({ testTimeout: 15_000 });

// This file chains real git and is not about the utility-QoS clamp, so what
// the product spawns runs at this run's own priority (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

// The review record at the end of a published story (docs/forge.md, "No-mistakes' attestation").
describe("the review record at the end of a published story", () => {
  // A numbered check of a contribution must not divert its later, reviewed
  // publication to a maintainer's review comment (docs/forge.md, "Contributing through an owned fork").
  it.for(["numbered read", "saved selection"] as const)(
    "republishes a reviewed fork push on the existing request after a %s",
    async (selection, { annotate }) => {
      const id = "ab12cd34";
      const branch = "fix-meter-example";
      const at = setup();
      const { repo } = await at.repos.setup({ kind: "init", name: "meter" });
      const dir = repo.path;
      const git = (...args: string[]) =>
        execFileSync("git", ["-C", dir, ...args], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        }).trim();
      const commit = (text: string, title: string) => {
        writeFileSync(join(dir, "README.md"), `${text}\n`);
        git("add", "README.md");
        git(
          "-c",
          "user.name=Sample Contributor",
          "-c",
          "user.email=contributor@example.test",
          "-c",
          "core.hooksPath=/dev/null",
          "commit",
          "--no-gpg-sign",
          "-qm",
          title,
        );
        return git("rev-parse", "HEAD");
      };
      const base = commit("Meter readings are saved.", "docs: describe the meter");
      git("switch", "-qc", branch);
      const title = "docs: clarify the meter example";
      const first = commit("Meter readings are saved in litres.", title);
      const bare = join(at.paths, "fork.git");
      git("init", "--bare", "-q", bare);
      const push = () => git("push", "-q", bare, branch);
      const pushed = () => git("--git-dir", bare, "rev-parse", `refs/heads/${branch}`);
      push();
      const source = {
        id: 912,
        fullName: "sample-contributor/meter",
        origin: "https://github.com/sample-contributor/meter.git",
      };
      const upstream = {
        id: 723,
        fullName: "meter-studio/meter",
        origin: "https://github.com/meter-studio/meter.git",
      };
      at.repos.configure(repo.id, { origin: upstream.origin, delivery: "direct-pr" });
      insertTask(at.tasks, { id, branch, repoId: repo.id, repoDir: dir, worktreeDir: dir });
      const contribution = { fork: source, upstream, destination: "upstream" } as const;
      seedDelivery(at.tasks, id, { contribution });
      at.readHead.mockImplementation(async () => git("rev-parse", "HEAD"));
      const pullNumber = 151;
      const otherNumber = 152;
      const projectPath = `/repos/${upstream.fullName}`;
      const pullPath = `${projectPath}/pulls/${pullNumber}`;
      const workflow = ".github/workflows/careful-review-check.yml";
      let description: string | undefined;
      let state = "open";
      let signedIn = true;
      const request = () => ({
        number: pullNumber,
        title,
        body: description,
        state,
        merged: false,
        mergeable: true,
        mergeable_state: "clean",
        html_url: `https://github.com/${upstream.fullName}/pull/${pullNumber}`,
        base: { ref: "main" },
        head: { ref: branch, sha: pushed(), repo: { id: source.id, full_name: source.fullName } },
      });
      const { forge, seen } = await stub(
        {
          [`GET ${projectPath}`]: () => ({
            json: {
              id: upstream.id,
              full_name: upstream.fullName,
              private: false,
              visibility: "public",
              permissions: { push: false },
              default_branch: "main",
            },
          }),
          [`GET ${projectPath}/branches/main`]: () => ({ json: { commit: { sha: base } } }),
          [`GET ${projectPath}/commits/${first}/check-runs`]: () => ({ json: { check_runs: [] } }),
          [`GET ${projectPath}/commits/${first}/status`]: () => ({ json: { statuses: [] } }),
          [`GET ${projectPath}/actions/runs`]: () => ({
            json: { total_count: 0, workflow_runs: [] },
          }),
          [`GET ${projectPath}/contents/.github/workflows`]: () => ({
            json: [{ type: "file", path: workflow }],
          }),
          [`GET ${projectPath}/contents/${workflow}`]: () => ({
            json: {
              encoding: "base64",
              content: Buffer.from(
                "# Reads the no-mistakes-pipeline-attestation\nname: Careful review\n",
              ).toString("base64"),
            },
          }),
          [`GET /repos/${source.fullName}/git/ref/heads/${branch}`]: () => ({
            json: { object: { type: "commit", sha: pushed() } },
          }),
          [`GET ${projectPath}/pulls`]: () => ({
            json: description === undefined ? [] : [request()],
          }),
          [`POST ${projectPath}/pulls`]: ({ body }) => {
            description = (body as { body: string }).body;
            return { status: 201, json: request() };
          },
          [`GET ${pullPath}`]: () => (signedIn ? { json: request() } : { status: 401 }),
          [`GET ${projectPath}/pulls/${otherNumber}`]: () => ({
            json: {
              ...request(),
              number: otherNumber,
              html_url: `https://github.com/${upstream.fullName}/pull/${otherNumber}`,
              body: "The example needs the unit used by the meter.",
              head: {
                ref: branch,
                sha: pushed(),
                repo: { id: 913, full_name: "sample-reviewer/meter" },
              },
            },
          }),
          [`PATCH ${pullPath}`]: ({ body }) => {
            description = (body as { body: string }).body;
            return { json: request() };
          },
          [`GET ${projectPath}/issues/${pullNumber}/comments`]: () => ({ json: [] }),
        },
        undefined,
        { owner: "meter-studio", name: "meter", source },
      );
      const service = createChangeDelivery({
        ...at,
        forgeFor: () => forge,
        validateRange: async () => {},
      });
      const stage = async (head: string) => {
        const { risk } = storyFixture();
        return stageChangePresentation(
          {
            title,
            base,
            head,
            publishable: true,
            why: ["The example does not give the unit."],
            whatChanged: ["The example names the unit used for meter readings."],
            before: ["The example omits the unit."],
            after: ["The example names litres."],
            noPicture: "This changes the text of a meter example.",
            views: [],
            checked: [{ check: "Example wording", result: "The example names the unit." }],
            verification: [],
            risk,
            requiredActions: [],
            unfinished: [],
            validationRows: [],
          },
          { taskId: id, worktree: dir, dir: at.paths },
        );
      };
      const reviewed = (head: string) =>
        seedDelivery(at.tasks, id, {
          reviewVerdict: "pass",
          reviewSha: head,
          liveValidation: noSurfaceProof(
            head,
            "example-reviewer",
            "The documentation-only contribution has no running surface.",
          ),
        });
      const open = async (head: string) => {
        const prepared = await service.publication.prepareStory(id, await stage(head));
        expect(prepared.revision, prepared.said).toBeDefined();
        return service.publication.open(id, { title, presentation: prepared.revision });
      };
      const records = (description: string | undefined) =>
        (description ?? "")
          .split(NO_MISTAKES_ATTESTATION_PREFIX)
          .slice(1)
          .map((record) => JSON.parse(record.split(" -->")[0] ?? ""));
      reviewed(first);
      expect(await open(first)).toContain(`Opened pull request #${pullNumber}`);
      const initialRecords = records(
        (await forge.pull(pullNumber, { description: true })).description,
      );
      expect(initialRecords).toEqual([
        expect.objectContaining({ head_sha: first, producer: "infinitary" }),
      ]);
      const contributionRows = () =>
        at.tasks.changesFor(id).filter((change) => change.handle?.number === pullNumber);
      const own = at.tasks.changeFor(id);
      expect(own?.handle?.number).toBe(pullNumber);
      let selectionReading: string;
      const earlierChecks: { head: string; at: number; name: string }[] = [];
      if (selection === "numbered read") {
        const absent = await service.checkTool.checkForCrew(id, {
          pull: pullNumber,
          absentChecks: {
            headSha: first,
            evidence: "The project has no check workflow on the fork branch.",
            localGate: "The documentation check passed.",
          },
        });
        expect(absent).toContain("absentChecks without pull");
        expect(at.tasks.get(id)?.delivery?.checkTarget).toBeUndefined();
        const numbered = await service.checkTool.checkForCrew(id, { pull: pullNumber });
        expect(numbered).toContain("waits for the original project's maintainers");
        expect(at.tasks.get(id)?.delivery?.checkTarget).toBeUndefined();
        selectionReading = numbered;
      } else {
        const target: MergeReview = {
          id: "mr58e81453ccc4",
          kind: "github",
          host: "github.com",
          owner: "meter-studio",
          name: "meter",
          number: pullNumber,
          branch,
          base: "main",
          headSha: first,
          headRepo: source.fullName,
          headRepoId: source.id,
          title,
          method: "squash",
          at: Date.now(),
        };
        // Without the owned contribution identity, the projection makes the second row an older app saved.
        seedDelivery(at.tasks, id, {
          contribution: undefined,
          checkTarget: target,
          mergeReviews: [target],
        });
        for (const [text, name] of [
          ["Check the meter against a litre measure.", "Example uses litres"],
          ["Check the meter against a calibrated litre measure.", "Meter example builds"],
        ] as const) {
          const head = commit(text, "docs: refine the meter example");
          push();
          expect((await forge.pull(pullNumber)).headSha).toBe(head);
          const atRead = target.at + earlierChecks.length + 1;
          const checks = {
            headSha: head,
            prNumber: pullNumber,
            items: [{ name, state: "success" as const }],
            complete: true,
            absenceDeclared: false,
          };
          seedDelivery(at.tasks, id, { headSha: head, ci: "green", ciAt: atRead, checks });
          earlierChecks.push({ head, at: atRead, name });
        }
        expect(contributionRows()).toHaveLength(2);
        seedDelivery(at.tasks, id, { contribution });
        signedIn = false;
        const needsSignIn = await service.publication.prepareStory(id, await stage(first));
        expect(needsSignIn.said).toContain("the captain signs in to GitHub");
        signedIn = true;
        state = "closed";
        const closed = await service.publication.prepareStory(id, await stage(first));
        expect(closed.said).toContain(`change: ${own?.id}`);
        expect(at.tasks.get(id)?.delivery?.checkTarget?.id).toBe(target.id);
        state = "open";
        selectionReading = closed.said;
      }
      const moved = commit(
        "Meter readings are recorded in litres.",
        "docs: specify the recorded unit",
      );
      push();
      const stale = await open(moved);
      expect(at.tasks.get(id)?.delivery?.checkTarget).toBeUndefined();
      expect(contributionRows().map((change) => change.id)).toEqual([own?.id]);
      const unreviewedRecords = records(
        (await forge.pull(pullNumber, { description: true })).description,
      );
      expect(unreviewedRecords).toEqual([]);
      reviewed(moved);
      const result = await open(moved);
      expect(result, result).toContain("waits for the original project's maintainers");
      const read = await forge.pull(pullNumber, { description: true });
      expect(read).toMatchObject({ number: pullNumber, headSha: moved, state: "open" });
      const republishedRecords = records(read.description);
      expect(republishedRecords).toEqual([
        {
          head_sha: moved,
          producer: "infinitary",
          steps: ["review", "test", "document"].map((step) => ({ step, status: "completed" })),
          live_validation: { verdict: "no-surface", live: 0, total: 0 },
        },
      ]);
      const versions = at.tasks.changeFor(id)?.versions ?? [];
      expect(versions.map((entry) => entry.head)).toEqual([
        first,
        ...earlierChecks.map((entry) => entry.head),
        moved,
      ]);
      for (const { head, at: readAt, name } of earlierChecks)
        expect(versions.find((entry) => entry.head === head)).toMatchObject({
          at: readAt,
          checks: { at: readAt, state: "green", snapshot: { items: [{ name, state: "success" }] } },
        });
      const other = await service.checkTool.checkForCrew(id, { pull: otherNumber });
      expect(other).toContain("This change comes from a contributor's fork");
      const writes = seen
        .filter(({ method }) => method !== "GET")
        .map(({ method, url }) => `${method} ${url}`);
      expect(writes).toEqual([
        `POST ${projectPath}/pulls`,
        `PATCH ${pullPath}`,
        `PATCH ${pullPath}`,
      ]);
      await annotate(
        JSON.stringify(
          {
            initialRecords,
            pushedHead: moved,
            selectionReading,
            contributionRows: contributionRows().map(({ handle }) => handle?.number),
            retainedVersions: versions.map(({ head, at, checks }) => ({
              head,
              at,
              checks: checks?.snapshot?.items,
            })),
            stale,
            unreviewedRecords,
            result,
            upstream: { number: read.number, head: read.headSha, state: read.state },
            republishedRecords,
            otherForkReading: other.split("\n").find((line) => line.includes("contributor's fork")),
            writes,
          },
          null,
          2,
        ),
        "forge-readback",
      );
    },
  );

  // The brief expansion reads the contribution's first base only after the older selection is cleared.
  it("prepares a brief story from the contribution's first base after a saved selection and a changed start", async () => {
    const id = "ab12cd34";
    const branch = "fix-meter-example";
    const at = setup();
    const { repo } = await at.repos.setup({ kind: "init", name: "meter" });
    const dir = repo.path;
    const git = (...args: string[]) =>
      execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" }).trim();
    git("config", "user.name", "Sample Contributor");
    git("config", "user.email", "contributor@example.test");
    const commit = (text: string, title: string) => {
      writeFileSync(join(dir, "README.md"), `${text}\n`);
      git("add", "README.md");
      git("commit", "--no-gpg-sign", "-qm", title);
      return git("rev-parse", "HEAD");
    };
    const original = commit("Meter readings are saved.", "docs: describe the meter");
    const main = git("branch", "--show-current");
    git("switch", "-qc", branch);
    const first = commit("Meter readings are saved in litres.", "docs: clarify the meter example");
    const upstream = {
      id: 723,
      fullName: "meter-studio/meter",
      origin: "https://github.com/meter-studio/meter.git",
    };
    const source = {
      id: 912,
      fullName: "sample-contributor/meter",
      origin: "https://github.com/sample-contributor/meter.git",
    };
    at.repos.configure(repo.id, {
      origin: upstream.origin,
      delivery: "direct-pr",
      rigor: "standard",
    });
    insertTask(at.tasks, { id, branch, repoId: repo.id, repoDir: dir, worktreeDir: dir });
    const contribution = { fork: source, upstream, destination: "upstream" } as const;
    seedDelivery(at.tasks, id, { contribution });
    const pullNumber = 151;
    const projectPath = `/repos/${upstream.fullName}`;
    const title = "docs: clarify the meter example";
    let head = first;
    const { forge } = await stub(
      {
        [`GET ${projectPath}`]: () => ({
          json: {
            id: upstream.id,
            full_name: upstream.fullName,
            private: false,
            visibility: "public",
            permissions: { push: false },
            default_branch: main,
          },
        }),
        [`GET ${projectPath}/pulls/${pullNumber}`]: () => ({
          json: {
            number: pullNumber,
            title,
            state: "open",
            merged: false,
            mergeable: true,
            mergeable_state: "clean",
            html_url: `https://github.com/${upstream.fullName}/pull/${pullNumber}`,
            base: { ref: main },
            head: { ref: branch, sha: head, repo: { id: source.id, full_name: source.fullName } },
          },
        }),
        [`GET ${projectPath}/pulls`]: () => ({ json: [] }),
      },
      undefined,
      { owner: "meter-studio", name: "meter", source },
    );
    const service = createChangeDelivery({
      ...at,
      forgeFor: () => forge,
      validateRange: async () => {},
    });
    at.readHead.mockImplementation(async () => git("rev-parse", "HEAD"));
    const { risk } = storyFixture();
    const staged = async (from: string, atHead: string, brief = false) => {
      const prepared = await stageChangePresentation(
        {
          title,
          base: from,
          head: atHead,
          publishable: true,
          why: ["The example does not give the unit."],
          whatChanged: ["The example names the unit used for meter readings."],
          before: ["The example omits the unit."],
          after: ["The example names litres."],
          noPicture: "This changes the text of a meter example.",
          views: [],
          checked: [{ check: "Example wording", result: "The example names the unit." }],
          verification: [],
          risk,
          requiredActions: [],
          unfinished: [],
          validationRows: [],
        },
        { taskId: id, worktree: dir, dir: at.paths },
      );
      return brief ? { ...prepared, brief: true as const } : prepared;
    };
    const firstStory = await service.publication.prepareStory(id, await staged(original, first));
    expect(firstStory.revision, firstStory.said).toBe(1);
    at.tasks.delivery.updateChangePresentation(id, (current) => {
      if (!current) throw new Error("The first story was not saved.");
      return {
        ...current,
        published: {
          revision: 1,
          head: first,
          state: "confirmed",
          region: "story",
          regionHash: "a".repeat(64),
          number: pullNumber,
        },
      };
    });
    git("switch", "-q", main);
    writeFileSync(join(dir, "SOURCE.md"), "The meter names its source.\n");
    git("add", "SOURCE.md");
    git("commit", "--no-gpg-sign", "-qm", "docs: name the meter's source");
    git("switch", "-q", branch);
    git("rebase", main);
    head = git("rev-parse", "HEAD");
    const target: MergeReview = {
      id: "mr58e81453ccc4",
      kind: "github",
      host: "github.com",
      owner: "meter-studio",
      name: "meter",
      number: pullNumber,
      branch,
      base: main,
      headSha: first,
      headRepo: source.fullName,
      headRepoId: source.id,
      title,
      method: "squash",
      at: Date.now(),
    };
    seedDelivery(at.tasks, id, { checkTarget: target, mergeReviews: [target] });
    const measured = git("merge-base", main, head);
    expect(measured).not.toBe(original);
    const brief = await service.publication.prepareStory(id, await staged(measured, head, true));
    expect(brief.revision, brief.said).toBe(2);
    expect(at.tasks.delivery.changePresentation(id, branch)?.revisions.at(-1)?.base).toBe(original);
  });

  // INF-1793, the captain: "it's my intended design to have infinitary's careful rigor be counted
  // as no-mistakes in those PR enforcements". Since INF-1876 the records decide, not the care's
  // name: a passed review and accepted live proof at the version write the lines at any care.
  // INF-7476, the captain's answer A: "Only where the project's checks read it, with no new
  // setting"; a crewmate asks for it where a failed check kept outside those files reads it.
  it.each([
    ["reviewed", true, undefined, true],
    ["standard", true, undefined, true],
    ["reviewed", false, undefined, false],
    ["reviewed", false, true, true],
  ] as const)(
    "INF-1793: a %s story, checks naming the record %s and a crewmate's ask %s, carries no-mistakes' attestation: %s",
    async (rigor, checksRead, record, carried) => {
      const at = await saved();
      at.tasks.placement.setDevice("ab12cd34", null);
      at.repos.configure(at.tasks.get("ab12cd34")!.repoId!, { rigor });
      at.forge.checksReadRecord = async () => checksRead;
      seedDelivery(at.tasks, "ab12cd34", {
        reviewVerdict: "pass",
        reviewSha: original,
        liveValidation: noSurfaceProof(original),
      });
      const title = "fix: explain the publication recovery";
      at.tasks.delivery.updateChangePresentation("ab12cd34", (current) => ({
        ...current!,
        revisions: [...current!.revisions, { ...at.story, revision: 2, title }],
      }));
      const ask = record ? { record } : {};
      await at.service.publication.open("ab12cd34", { title, presentation: 2, ...ask });
      const body = at.forge.change?.body ?? "";
      expect(at.tasks.delivery.changePresentation("ab12cd34")?.published?.revision).toBe(2);
      expect(body).not.toContain("infinitary-story");
      expect(body.includes(NO_MISTAKES_SIGNATURE)).toBe(carried);
      const start =
        body.indexOf(NO_MISTAKES_ATTESTATION_PREFIX) + NO_MISTAKES_ATTESTATION_PREFIX.length;
      expect(start >= NO_MISTAKES_ATTESTATION_PREFIX.length).toBe(carried);
      if (!carried) return;
      expect(JSON.parse(body.slice(start, body.indexOf(" -->", start)))).toEqual({
        head_sha: original,
        steps: [
          { step: "review", status: "completed" },
          { step: "test", status: "completed" },
          { step: "document", status: "completed" },
        ],
        producer: "infinitary",
      });
    },
  );
});
