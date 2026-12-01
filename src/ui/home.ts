/**
 * Crosby Lens home dashboard — the landing screen.
 *
 * The session list is a destination BEHIND the dashboard, not the front door:
 * the glasses should answer "what needs my attention?" in one tap, not make
 * the wearer pick a chat session first.
 *
 * Rows are reported to the glasses as a native list; a tap comes back as an
 * index into what is currently displayed, so `rows` and `ids` are built
 * together and stay together (same rule as the session list).
 */

export type LensAction = "attention" | "meeting" | "risk" | "agents" | "sessions";

export interface HomeView {
  rows: string[];
  ids: LensAction[];
}

const HOME: { id: LensAction; label: string }[] = [
  { id: "attention", label: "● Attention" },
  { id: "meeting", label: "  Next meeting" },
  { id: "risk", label: "  At risk" },
  { id: "agents", label: "  Agent status" },
  { id: "sessions", label: "  Sessions" },
];

export function buildHomeView(): HomeView {
  return { rows: HOME.map((r) => r.label), ids: HOME.map((r) => r.id) };
}

/** Display-format guardrail appended to every canned lens query. */
const FORMAT_SUFFIX =
  " Answer in at most 4 short lines, plain text, no markdown, initials only " +
  "for client names, suitable for a 576x288 glasses display.";

const QUERIES: Record<Exclude<LensAction, "sessions">, string> = {
  attention: "What needs my attention?",
  meeting: "Brief me on my next meeting.",
  risk: "What is at risk this week?",
  agents: "What are my named agents working on right now?",
};

export function lensQuery(id: LensAction): string | null {
  if (id === "sessions") return null;
  return QUERIES[id] + FORMAT_SUFFIX;
}

export function lensTitle(id: LensAction): string {
  switch (id) {
    case "attention": return "Attention";
    case "meeting": return "Next meeting";
    case "risk": return "At risk";
    case "agents": return "Agents";
    case "sessions": return "Sessions";
  }
}
