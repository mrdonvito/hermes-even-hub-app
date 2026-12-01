import type { AppState } from "../state/store";
import { sessionsNew, sessionsSwitch, textMsg, sessionsList } from "../protocol";
import { sessionForListIndex } from "../ui/session-list";
import { lensQuery, lensTitle, type LensAction } from "../ui/home";
import { nextThreadViewportCursor, previousThreadViewportIndex } from "../ui/stream";

export type Gesture = "click" | "doubleClick" | "scrollUp" | "scrollDown";

export type Effect =
  | { kind: "send"; frame: string }
  | { kind: "startMic" }
  | { kind: "stopMic" }
  | { kind: "lens"; title: string; query: string }
  | { kind: "exit" };

export interface DispatchResult { state: AppState; effects: Effect[]; }

const enterSession = (s: AppState, active: string | null, returnTo?: "home" | "list"): AppState => ({
  ...s, screen: "session", returnTo: returnTo ?? s.returnTo, phase: "idle", stream: [],
  pending: null, turn: "idle", scrollPage: null,
  history: { loadingFor: active, failedFor: null },
  sessions: { ...s.sessions, active },
});

const goHome = (s: AppState): AppState => ({ ...s, screen: "home", returnTo: "home" });

/**
 * The session ids of the rows currently DISPLAYED, captured at render time.
 * `ids[i]` is the session for row `i`, or null for the ＋New row.
 *
 * A tap arrives as an index into what is on screen, and the list re-sorts by
 * recency whenever a `sessions` frame lands — so the index has to be resolved
 * against the snapshot the wearer was looking at, not against live state.
 */
export interface ListSnapshot {
  ids: (string | null)[];
}

export function dispatch(s: AppState, g: Gesture, index?: number, shown?: ListSnapshot): DispatchResult {
  if (s.screen === "home") {
    if (g === "doubleClick") return { state: s, effects: [{ kind: "exit" }] };
    if (g !== "click") return { state: s, effects: [] };
    const i = index ?? 0;
    const id: LensAction | undefined = shown?.ids[i] as LensAction | undefined;
    if (!id) return { state: s, effects: [] };
    if (id === "sessions") {
      return { state: { ...s, screen: "list", returnTo: "list" }, effects: [{ kind: "send", frame: sessionsList() }] };
    }
    const query = lensQuery(id);
    if (!query) return { state: s, effects: [] };
    return {
      state: { ...enterSession(s, s.lensSession ?? null, "home"), pendingLens: { title: lensTitle(id), query } },
      effects: [{ kind: "lens", title: lensTitle(id), query }],
    };
  }
  if (s.screen === "list") {
    if (!s.sessionsLoaded) return { state: s, effects: [] };
    if (g === "click") {
      const i = index ?? 0; // proto3 omits index 0 → undefined means the ＋New row
      if (i === 0) return { state: enterSession(s, null, "list"), effects: [{ kind: "send", frame: sessionsNew() }] };
      // Falls back to live state when no snapshot is supplied, so existing
      // callers keep their current behaviour.
      const id = shown ? shown.ids[i] ?? null : sessionForListIndex(s.sessions.items, i)?.id ?? null;
      if (!id) return { state: s, effects: [] };
      return { state: enterSession(s, id, "list"), effects: [{ kind: "send", frame: sessionsSwitch(id) }] };
    }
    if (g === "doubleClick") return { state: s, effects: [{ kind: "exit" }] };
    return { state: s, effects: [] };
  }
  // screen === "session"
  if (s.phase === "idle") {
    if (g === "click") return { state: { ...s, phase: "recording", scrollPage: null }, effects: [{ kind: "startMic" }] };
    if (g === "doubleClick") {
      const back: AppState = s.returnTo === "home"
        ? goHome({ ...s, phase: "idle", pending: null })
        : { ...s, screen: "list", phase: "idle", pending: null };
      return { state: back, effects: [{ kind: "send", frame: sessionsList() }] };
    }
    if (g === "scrollUp") {
      const prev = previousThreadViewportIndex(s.stream, s.scrollPage);
      return prev === s.scrollPage ? { state: s, effects: [] } : { state: { ...s, scrollPage: prev }, effects: [] };
    }
    if (g === "scrollDown") {
      const next = nextThreadViewportCursor(s.stream, s.scrollPage);
      return next === s.scrollPage ? { state: s, effects: [] } : { state: { ...s, scrollPage: next }, effects: [] };
    }
    return { state: s, effects: [] };
  }
  if (s.phase === "recording") {
    if (g === "click") return { state: { ...s, phase: "transcribing" }, effects: [{ kind: "stopMic" }] };
    if (g === "doubleClick") return { state: { ...s, phase: "idle" }, effects: [{ kind: "stopMic" }] };
    return { state: s, effects: [] };
  }
  if (s.phase === "transcribing") {
    if (g === "doubleClick") return { state: { ...s, phase: "idle" }, effects: [] };
    return { state: s, effects: [] };
  }
  if (s.phase === "review") {
    if (g === "click" && s.pending) {
      const text = s.pending.transcript;
      return {
        state: { ...s, stream: [...s.stream, { kind: "user", text }], pending: null, phase: "idle", turn: "thinking", scrollPage: null },
        effects: [{ kind: "send", frame: textMsg(text) }],
      };
    }
    if (g === "scrollDown") return { state: { ...s, pending: null, phase: "idle" }, effects: [] };
    if (g === "doubleClick") {
      const back: AppState = s.returnTo === "home"
        ? goHome({ ...s, phase: "idle", pending: null })
        : { ...s, screen: "list", phase: "idle", pending: null };
      return { state: back, effects: [{ kind: "send", frame: sessionsList() }] };
    }
    return { state: s, effects: [] };
  }
  return { state: s, effects: [] };
}
