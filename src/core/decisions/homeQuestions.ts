import type { FmEvent } from "@shared/events";
import { offeringKey } from "@shared/modelSlots";
import { crewmateTurnsDir } from "../paths";
import type { PiAuthService } from "../pi/piAuth";
import { startProgramQuestions } from "../program/programQuestions";
import { namedPremiumUnasked } from "../program/programScript";
import type { QuotaService } from "../quota/quotaService";
import { DecisionKindClassifier } from "../routing/decisionKindClassifier";
import type { HomeRouting } from "../routing/homeRouting";
import { ModelTurns, type ModelTurnsOptions } from "../session/modelTurns";
import type { SessionFactories } from "../session/session";
import type { TaskService } from "../tasks/taskService";
import { startHomeDecisions } from "./homeDecisions";

type DecisionOptions = Parameters<typeof startHomeDecisions>[0];
type ProgramOptions = Parameters<typeof startProgramQuestions>[0];

/**
 * The home's typed, bounded questions (docs/decision-models.md): the decision
 * models any module asks, a program's own questions, the spawn classifier and
 * the bounded model turns crewmates ask (docs/model-turns.md).
 */
export function startHomeQuestions({
  paths,
  standIns,
  settings,
  secrets,
  vault,
  auth,
  routing,
  quota,
  tasks,
  sessionFactories,
  noteCutOff,
  recordUsage,
  mergeUseOff,
  broadcastEvent,
}: {
  paths: DecisionOptions["paths"] & Parameters<typeof crewmateTurnsDir>[0];
  standIns: DecisionOptions["standIns"];
  settings: DecisionOptions["settings"] & ProgramOptions["settings"];
  secrets: DecisionOptions["secrets"];
  vault: DecisionOptions["vault"];
  auth: Pick<PiAuthService, "modelRuntime">;
  routing: Pick<
    HomeRouting,
    | "decisionServedModels"
    | "capabilityFor"
    | "decisionNamedModels"
    | "accounts"
    | "availableModels"
    | "slots"
    | "router"
  >;
  quota: Pick<QuotaService, "latestModels">;
  tasks: Pick<TaskService, "get">;
  sessionFactories: SessionFactories;
  noteCutOff: ModelTurnsOptions["noteCutOff"];
  mergeUseOff?: () => void;
  recordUsage: DecisionOptions["recordUsage"] &
    ProgramOptions["recordUsage"] &
    ModelTurnsOptions["recordUsage"];
  broadcastEvent: (event: FmEvent) => void;
}) {
  const { decisionServedModels, capabilityFor, decisionNamedModels, accounts, slots } = routing;
  // The decision models (decisions/homeDecisions.ts): typed, bounded questions for any module.
  const questionModels = {
    availableModels: () => decisionServedModels(),
    capabilityFor,
    quotaModels: () => quota.latestModels(),
    sessions: sessionFactories,
    // Whoever observes a typed cut-off records it on the account.
    noteCutOff,
  };
  const selectQuestionAccount = (taskId: string, piProviderId: string) =>
    accounts.selectForSpawn(taskId, piProviderId);
  const levelsWait = () => slots.routable(routing.availableModels()).rung === "waiting";
  const { decisions, moveKeys: moveDecisionKeys } = startHomeDecisions({
    paths,
    standIns,
    settings,
    secrets,
    vault,
    baseRuntime: auth.modelRuntime,
    adapted: {
      ...questionModels,
      namedModels: () => decisionNamedModels(),
      levelsWait,
    },
    selectAccount: selectQuestionAccount,
    mergeUseOff,
    recordUsage,
    onNote: (text) => broadcastEvent({ type: "firstmate_note", text }),
  });
  // A program's ask() is answered by the person's own models, apart from
  // the decision models (programs/programQuestions.ts).
  const programQuestions = startProgramQuestions({
    paths,
    settings,
    vault,
    baseRuntime: auth.modelRuntime,
    models: questionModels,
    levelsWait,
    selectAccount: selectQuestionAccount,
    recordUsage,
  });
  // The class's first consumer (S7a): what a spawn IS, so the captain's table can route it.
  const classifier = new DecisionKindClassifier(decisions);
  const modelTurns = new ModelTurns({
    dirFor: (taskId) => crewmateTurnsDir(paths, taskId),
    namedModels: () => decisionNamedModels(),
    premiumUnasked: (taskId, model) => {
      const named = offeringKey(model);
      const task = tasks.get(taskId);
      return Boolean(
        namedPremiumUnasked(
          routing.router,
          { model: named, override_model_id: named },
          task,
          task?.shape?.override_model_id,
          model,
        ),
      );
    },
    selectAccount: (taskId, model) =>
      accounts.selectForSpawn(taskId, model.provider, { model: model.id }),
    runtimeFor: (accountId) => vault.runtimeFor(accountId),
    open: sessionFactories.pi.open,
    recordUsage,
    noteCutOff,
  });
  return { decisions, moveDecisionKeys, programQuestions, classifier, modelTurns };
}
