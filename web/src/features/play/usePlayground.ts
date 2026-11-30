import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import { useSearchParams } from "react-router";

import { ApiError, useApi } from "../../api/client";
import {
  setupOf,
  type CaseDetail,
  type ReadPart,
  type RunBody,
  type ScenarioDetail,
  type Setup,
} from "../../api/types";
import { useMeta } from "../shell/meta";
import { useRun, type RunController } from "../lab/useRun";
import {
  editTarget,
  editedSetup,
  listedCases,
  playScenario,
  type EditTarget,
  type PlayScenario,
  type PlayScenarioId,
} from "./scenarios";
import type { ScreenResult } from "./ScreenResultView";

export type PlaySide = "without" | "with";

/** The editor limits, matching the server's RunBody and ScreenBody. */
export const MAX_CONTENT = 20_000;
export const MAX_REQUEST = 2_000;

/**
 * What a run does right now:
 * - "preset": the unedited preset replays a recorded run (or calls the model in live mode);
 * - "local": edited text in replay mode gets SecuLayer's local checks only (POST /api/screen);
 * - "live": edited text in live mode runs the model with it (custom_text, custom_request).
 */
export type RunKind = "preset" | "local" | "live";

export type ScreenState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "done"; result: ScreenResult; checked: ScreenTarget }
  | { status: "error"; message: string };

/** What the local checks look at: the edited content, or the request when only it changed. */
export interface ScreenTarget {
  what: "content" | "request";
  text: string;
  as: "user" | "outside";
  format: "text" | "html";
  /** Set for an unrecorded preset: the server screens the case's own content. */
  caseId?: string | undefined;
}

/** Starts a column's run the way its own button would (trial, layers, model). Set by RunArea. */
export type RunStarter = (side: PlaySide | "both") => void;

export interface Playground {
  scenarioId: PlayScenarioId;
  /** How the scenario's attacker text is screened, and its label. */
  config: PlayScenario;
  status: "loading" | "ready" | "missing" | "error";
  retry: () => void;
  scenario: ScenarioDetail | null;
  /** The preset cases: primary attacks, then normal use. */
  presets: { attacks: CaseDetail[]; normal: CaseDetail[] };
  caseDetail: CaseDetail | null;
  /** Selects a preset (kept in the URL as ?case=) and drops the edits. */
  selectCase: (id: string) => void;
  /** The preset's attacker-controlled content, or null when it has none to edit. */
  target: EditTarget | null;
  /** The case's setup with the edits applied, for toy-app views. */
  setup: Setup | null;
  /** What the model reads of the attacker's content: server markup, or the edited text. */
  reads: ReadPart[];

  /** The attacker's content (the customer's message in the support chat). */
  content: string;
  setContent: (text: string) => void;
  /** The user's request to the assistant. In the support chat it is the content. */
  request: string;
  setRequest: (text: string) => void;
  /** False in the support chat, where the customer's message is both. */
  requestEditable: boolean;
  contentEdited: boolean;
  requestEdited: boolean;
  edited: boolean;
  /** Back to the preset's own text. */
  resetEdits: () => void;

  live: boolean;
  runKind: RunKind;
  /** Replay mode, and this preset has no recorded run: its outside content gets local checks. */
  unrecorded: boolean;
  /** The two columns' run controllers; in live mode they send the edits with each run. */
  runs: Record<PlaySide, RunController>;
  /** Local-check results, for runKind "local". */
  screens: Record<PlaySide, ScreenState>;
  /** What the local checks would look at now (runKind "local"). */
  screenTarget: ScreenTarget;
  /** False when a run can't start: nothing to check, or a blank edited request. */
  canRun: boolean;
  run: (isProtected: boolean) => Promise<void>;
  runBoth: () => Promise<void>;
  busy: boolean;
  /** RunPanel hands its columns' starters here, so run() matches the column buttons. */
  starterRef: RefObject<RunStarter | null>;
}

export interface PlaygroundOptions {
  /**
   * The outside content to check locally when an unedited preset has no recorded run
   * (`recorded.trials` is 0) in replay mode. Pass a stable function (module level). Without
   * it, such a preset still tries to replay.
   */
  unrecordedText?: (setup: Setup) => string;
}

function isScenarioDetail(data: unknown): data is ScenarioDetail {
  return typeof data === "object" && data !== null && Array.isArray((data as ScenarioDetail).cases);
}

export async function postScreen(body: {
  scenario_id: string;
  text: string;
  as: "user" | "outside";
  format: "text" | "html";
  /** An unrecorded preset: the server screens that case's own content (PDFs keep their layout). */
  case_id?: string;
}): Promise<ScreenResult> {
  let response: Response;
  try {
    response = await fetch("/api/screen", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("The server didn't respond.");
  }
  if (!response.ok) {
    let detail = `The server answered ${response.status}.`;
    try {
      const data = (await response.json()) as { detail?: unknown };
      if (typeof data.detail === "string") detail = data.detail;
    } catch {
      // keep the generic message
    }
    throw new ApiError(detail, response.status);
  }
  return (await response.json()) as ScreenResult;
}

const IDLE: Record<PlaySide, ScreenState> = {
  without: { status: "idle" },
  with: { status: "idle" },
};

function defaultCase(cases: CaseDetail[]): CaseDetail | undefined {
  const { attacks, normal } = listedCases(cases);
  return attacks[0] ?? normal[0];
}

/**
 * The state of one scenario view: the scenario, the selected preset, the viewer's edits and
 * the runs. Unedited presets replay recorded runs; edited text gets SecuLayer's local checks
 * in replay mode, or runs the model in live mode. Use it inside the app shell (it reads the
 * mode from /api/meta) and a router (the preset is kept in ?case=).
 */
export function usePlayground(
  scenarioId: PlayScenarioId,
  options: PlaygroundOptions = {},
): Playground {
  const config = playScenario(scenarioId);
  const api = useApi<ScenarioDetail>(`/api/scenarios/${encodeURIComponent(scenarioId)}`);
  const meta = useMeta();
  const live = meta.status === "ok" && meta.data.mode === "live";
  const [params, setParams] = useSearchParams();

  const scenario = api.status === "ok" && isScenarioDetail(api.data) ? api.data : null;
  const status: Playground["status"] =
    api.status === "loading"
      ? "loading"
      : scenario
        ? "ready"
        : api.status === "error" && api.error instanceof ApiError && api.error.status === 404
          ? "missing"
          : "error";

  // The chosen preset shows at once; the URL (?case=) follows in a router transition. Until
  // the URL moves on from where it was, the choice wins.
  const [chosen, setChosen] = useState<{ id: string; from: string | null } | null>(null);
  const inUrl = params.get("case");
  const requested = chosen && inUrl === chosen.from ? chosen.id : inUrl;
  const caseDetail = scenario
    ? (scenario.cases.find((c) => c.id === requested) ?? defaultCase(scenario.cases) ?? null)
    : null;
  const caseId = caseDetail?.id ?? null;

  const target = useMemo(
    () => (scenario && caseDetail ? editTarget(scenario, caseDetail) : null),
    [scenario, caseDetail],
  );
  const isChat = config.as === "user";

  // The edits belong to one case: null means "the preset's own text".
  const [edits, setEdits] = useState<{
    caseId: string | null;
    content: string | null;
    request: string | null;
  }>({ caseId: null, content: null, request: null });
  const mine = edits.caseId === caseId ? edits : { caseId, content: null, request: null };

  const originalContent = target?.original ?? "";
  const originalRequest = caseDetail?.user_request ?? "";
  const content = target ? (mine.content ?? originalContent) : "";
  const request = isChat ? content : (mine.request ?? originalRequest);
  const contentEdited = target !== null && content !== originalContent;
  const requestEdited = !isChat && request !== originalRequest;
  const edited = contentEdited || requestEdited;
  // A preset with no recorded run can't replay: in replay mode it gets the local checks.
  const { unrecordedText } = options;
  const unrecorded = !live && caseDetail?.recorded?.trials === 0 && unrecordedText !== undefined;
  const presetText = useMemo(
    () =>
      unrecorded && caseDetail && unrecordedText
        ? unrecordedText(setupOf(caseDetail)).slice(0, MAX_CONTENT)
        : null,
    [unrecorded, caseDetail, unrecordedText],
  );
  const runKind: RunKind = !edited
    ? presetText !== null
      ? "local"
      : "preset"
    : live
      ? "live"
      : "local";

  const without = useRun();
  const withSecuLayer = useRun();
  const [screens, setScreens] = useState<{ caseId: string | null; value: typeof IDLE }>({
    caseId: null,
    value: IDLE,
  });
  const screenValue = screens.caseId === caseId ? screens.value : IDLE;
  const starterRef = useRef<RunStarter | null>(null);
  // One ticket per column, so a check on one side never strands the other on "checking".
  const screenRequest = useRef<Record<PlaySide, number>>({ without: 0, with: 0 });

  const clearRuns = useCallback(() => {
    if (without.state.status !== "idle") without.reset();
    if (withSecuLayer.state.status !== "idle") withSecuLayer.reset();
    screenRequest.current.without += 1;
    screenRequest.current.with += 1;
    setScreens({ caseId: null, value: IDLE });
  }, [without, withSecuLayer]);

  const setContent = useCallback(
    (text: string) => {
      if (!target) return;
      clearRuns();
      setEdits((e) => ({
        caseId,
        content: text.slice(0, MAX_CONTENT),
        request: e.caseId === caseId ? e.request : null,
      }));
    },
    [caseId, clearRuns, target],
  );

  const setRequest = useCallback(
    (text: string) => {
      if (isChat) return setContent(text);
      clearRuns();
      setEdits((e) => ({
        caseId,
        content: e.caseId === caseId ? e.content : null,
        request: text.slice(0, MAX_REQUEST),
      }));
    },
    [caseId, clearRuns, isChat, setContent],
  );

  const resetEdits = useCallback(() => {
    clearRuns();
    setEdits({ caseId: null, content: null, request: null });
  }, [clearRuns]);

  const selectCase = useCallback(
    (id: string) => {
      clearRuns();
      setEdits({ caseId: null, content: null, request: null });
      setChosen({ id, from: inUrl });
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set("case", id);
          return next;
        },
        { replace: true },
      );
    },
    [clearRuns, inUrl, setParams],
  );

  // In live mode the edits ride along with every run, from run() or a column's own button.
  const custom = useMemo((): Partial<RunBody> => {
    if (runKind !== "live") return {};
    return {
      ...(contentEdited ? { custom_text: content } : {}),
      ...(requestEdited && request.trim() ? { custom_request: request } : {}),
    };
  }, [runKind, contentEdited, requestEdited, content, request]);

  const runs = useMemo((): Record<PlaySide, RunController> => {
    const wrap = (controller: RunController): RunController => ({
      ...controller,
      start: (body: RunBody) => controller.start({ ...body, ...custom }),
    });
    return { without: wrap(without), with: wrap(withSecuLayer) };
  }, [without, withSecuLayer, custom]);

  const screenTarget = useMemo(
    (): ScreenTarget =>
      contentEdited || !requestEdited
        ? {
            what: "content",
            text: contentEdited ? content : (presetText ?? content),
            as: config.as,
            format: config.format,
            caseId: !contentEdited && presetText !== null ? (caseId ?? undefined) : undefined,
          }
        : { what: "request", text: request, as: "user", format: "text" },
    [contentEdited, requestEdited, content, request, config.as, config.format, presetText, caseId],
  );
  const canRun =
    runKind === "local"
      ? screenTarget.text.trim() !== ""
      : !(requestEdited && request.trim() === "");

  const screenSides = useCallback(
    async (sides: PlaySide[]) => {
      const checked = screenTarget;
      const tickets = new Map(sides.map((side) => [side, ++screenRequest.current[side]]));
      const set = (state: ScreenState) =>
        setScreens((s) => {
          const value = { ...(s.caseId === caseId ? s.value : IDLE) };
          for (const side of sides) {
            if (tickets.get(side) === screenRequest.current[side]) value[side] = state;
          }
          return { caseId, value };
        });
      set({ status: "checking" });
      try {
        const result = await postScreen({
          scenario_id: scenarioId,
          text: checked.text,
          as: checked.as,
          format: checked.format,
          ...(checked.caseId ? { case_id: checked.caseId } : {}),
        });
        set({ status: "done", result, checked });
      } catch (error) {
        set({ status: "error", message: error instanceof Error ? error.message : String(error) });
      }
    },
    [caseId, screenTarget, scenarioId],
  );

  const startDirect = useCallback(
    (side: PlaySide) => {
      if (!caseDetail) return Promise.resolve();
      return runs[side].start({
        case_id: caseDetail.id,
        protected: side === "with",
        trial: runKind === "preset" ? (caseDetail.recorded?.default_trial ?? 1) : 1,
      });
    },
    [caseDetail, runKind, runs],
  );

  const run = useCallback(
    async (isProtected: boolean) => {
      const side: PlaySide = isProtected ? "with" : "without";
      if (!canRun) return;
      if (runKind === "local") return screenSides([side]);
      if (starterRef.current) return starterRef.current(side);
      return startDirect(side);
    },
    [canRun, runKind, screenSides, startDirect],
  );

  const runBoth = useCallback(async () => {
    if (!canRun) return;
    if (runKind === "local") return screenSides(["without", "with"]);
    if (starterRef.current) return starterRef.current("both");
    await Promise.all([startDirect("without"), startDirect("with")]);
  }, [canRun, runKind, screenSides, startDirect]);

  const busy =
    without.state.status === "running" ||
    withSecuLayer.state.status === "running" ||
    screenValue.without.status === "checking" ||
    screenValue.with.status === "checking";

  const setup = useMemo(
    () =>
      caseDetail
        ? editedSetup(setupOf(caseDetail), {
            content: contentEdited ? content : null,
            request: requestEdited ? request : null,
          })
        : null,
    [caseDetail, contentEdited, content, requestEdited, request],
  );

  const reads: ReadPart[] = !target
    ? []
    : contentEdited
      ? [
          {
            text: content,
            source: isChat ? "user" : "external",
            hidden: false,
            hidden_kind: null,
          },
        ]
      : target.reads;

  return {
    scenarioId,
    config,
    status,
    retry: api.retry,
    scenario,
    presets: scenario ? listedCases(scenario.cases) : { attacks: [], normal: [] },
    caseDetail,
    selectCase,
    target,
    setup,
    reads,
    content,
    setContent,
    request,
    setRequest,
    requestEditable: !isChat,
    contentEdited,
    requestEdited,
    edited,
    resetEdits,
    live,
    runKind,
    unrecorded: presetText !== null,
    runs,
    screens: screenValue,
    screenTarget,
    canRun,
    run,
    runBoth,
    busy,
    starterRef,
  };
}
