/**
 * Directed-mode helpers for murals briefs.
 * Empty / missing scene+cast must be a no-op so Auto briefs stay identical.
 */

import { STYLE_MAX } from "./limits";

/** Max length of the Directed Style field (admin form + API). */
export const DIRECTED_STYLE_MAX = STYLE_MAX;

export type MuralDirection = {
  scene?: string;
  cast?: string;
  /**
   * Binding style/medium/palette in the admin's own words. When set, the random
   * style lane (v2) or style mix dials (v3) are skipped for the run.
   */
  style?: string;
  /**
   * Extra binding requirements in the admin's own words (anything that does
   * not belong in Scene, Cast or Style).
   */
  notes?: string;
  /**
   * One-line focus. Only carried here when there is no Source: with a Source it
   * travels in the season record's FOCUS line instead.
   */
  focus?: string;
};

export type DirectedCastLine = {
  name: string;
  description: string;
};

const FACTION_TYPE_RE = /\b(Human|Cat|Alien|Agent|Zombie)\b/i;

/**
 * Directed Cast "Name / Token ID" only: whole number, optionally with a leading #.
 * Returns null for normal names (e.g. "Dexro").
 */
export function parseDirectedTokenId(raw: string): number | null {
  const trimmed = raw.trim();
  const match = /^#?(\d+)$/.exec(trimmed);
  if (!match) return null;
  const n = Number(match[1]);
  if (!Number.isInteger(n) || n < 0 || n > 9999) return null;
  return n;
}

/** Trim and drop empties; returns undefined when every field is blank. */
export function normalizeDirection(
  direction?: MuralDirection | null
): MuralDirection | undefined {
  if (!direction) return undefined;
  const scene =
    typeof direction.scene === "string" ? direction.scene.trim() : "";
  const cast = typeof direction.cast === "string" ? direction.cast.trim() : "";
  const style =
    typeof direction.style === "string" ? direction.style.trim() : "";
  const notes =
    typeof direction.notes === "string" ? direction.notes.trim() : "";
  const focus =
    typeof direction.focus === "string" ? direction.focus.trim() : "";
  if (!scene && !cast && !style && !notes && !focus) return undefined;
  return {
    ...(scene ? { scene } : {}),
    ...(cast ? { cast } : {}),
    ...(style ? { style } : {}),
    ...(notes ? { notes } : {}),
    ...(focus ? { focus } : {}),
  };
}

export function hasDirectedContent(
  direction?: MuralDirection | null
): boolean {
  return Boolean(normalizeDirection(direction));
}

/** Parse "Name: description" lines; lines without a colon are name-only. */
export function parseDirectedCastLines(castText: string): DirectedCastLine[] {
  const lines: DirectedCastLine[] = [];
  for (const raw of castText.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx === -1) {
      lines.push({ name: line, description: "" });
      continue;
    }
    const name = line.slice(0, idx).trim();
    if (!name) continue;
    lines.push({ name, description: line.slice(idx + 1).trim() });
  }
  return lines;
}

/** If the admin description names a faction type, return the canonical form. */
export function typeFromDirectedDescription(
  description: string
): string | undefined {
  const match = FACTION_TYPE_RE.exec(description);
  if (!match) return undefined;
  const raw = match[1];
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

/** True when every Directed cast line carries its own description. */
export function allDirectedCastLinesDescribed(
  direction?: MuralDirection | null
): boolean {
  const cast = normalizeDirection(direction)?.cast;
  if (!cast) return false;
  const lines = parseDirectedCastLines(cast);
  return lines.length > 0 && lines.every((line) => line.description.trim());
}

type BindingCastMember = {
  name: string;
  status: string;
};

function joinList(parts: string[]): string {
  return parts.length === 1
    ? parts[0]!
    : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/**
 * Header used whenever the direction carries more than scene and cast
 * (style, notes or focus). Scene+cast only keeps its original wording.
 */
function bindingHeaderGeneral(d: MuralDirection): string {
  const parts = [
    d.scene ? "scene" : "",
    d.cast ? "cast" : "",
    d.style ? "style" : "",
    d.notes ? "notes" : "",
    d.focus ? "focus" : "",
  ].filter(Boolean);
  const list = joinList(parts);
  const keepParts: string[] = [];
  if (d.scene || d.cast) {
    keepParts.push(
      "do not substitute, add, or drop the named characters or the required event"
    );
  }
  if (d.style) keepParts.push("do not replace the style");
  const keep =
    keepParts.length > 0
      ? ` ${keepParts.join(", and ").replace(/^./, (c) => c.toUpperCase())}.`
      : "";
  return `- BINDING DIRECTION (requirements, not suggestions). The ${list} below ${
    parts.length === 1 ? "is a binding requirement" : "are binding requirements"
  } for the picture.${keep} ${
    d.style
      ? "Composition and texture remain free to choose."
      : "Style, palette, medium, composition, and texture remain free to choose."
  }`;
}

/**
 * Fidelity rule for concrete details in the scene and cast. Added whenever the
 * direction has a scene or a cast, so the brief writer does not drop or reword
 * what the admin wrote (held objects and clothing above all).
 */
const FIDELITY_LINE =
  "- FIDELITY (binding): every concrete detail in the scene and cast descriptions above must appear in the imagePrompt, in the admin's own wording as closely as possible. This applies above all to held objects (and which hand holds what) and to clothing, and equally to any other named prop, pose or place. Do not summarise a detail away, do not paraphrase it into something vaguer, and do not move a detail later in the imagePrompt than where the admin wrote it relative to the other details: keep the admin's order. The banned-word rule for the imagePrompt still applies and is the only permitted exception.";

/**
 * BINDING DIRECTION block inserted after style (and cast) rules.
 * Returns "" when direction is absent or both fields empty — must not
 * change the brief string in that case (leading newline is included only
 * when content is present so the template stays byte-identical).
 * When resolvedCast is provided (Directed lookup), matched members' API
 * names label the cast lines instead of a raw token id.
 */
export function bindingDirectionSection(
  direction?: MuralDirection | null,
  resolvedCast?: BindingCastMember[]
): string {
  const d = normalizeDirection(direction);
  if (!d) return "";

  const lines: string[] = [
    d.style || d.notes || d.focus
      ? bindingHeaderGeneral(d)
      : `- BINDING DIRECTION (requirements, not suggestions). The scene and cast below are binding requirements for the picture: do not substitute, add, or drop the named characters or the required event. Style, palette, medium, composition, and texture remain free to choose.`,
  ];
  if (d.scene) {
    lines.push(
      `- Required scene/event (this event must happen in the picture): ${d.scene}`
    );
  }
  if (d.cast) {
    const castLines = parseDirectedCastLines(d.cast);
    const castBody =
      castLines.length > 0
        ? castLines
            .map((line, index) => {
              const resolved = resolvedCast?.[index];
              const label =
                resolved?.status === "matched" && resolved.name.trim()
                  ? resolved.name.trim()
                  : line.name;
              return line.description
                ? `  - ${label}: ${line.description}`
                : `  - ${label}`;
            })
            .join("\n")
        : `  ${d.cast}`;
    lines.push(
      `- Required cast (use exactly these characters; choose only how they are arranged). Each line below is one figure, and these are the only figures in the picture: add no other fighters, bystanders, companions, or crowds, and let no scene beat add a figure. Where a line has a description, put that description into the imagePrompt as written: keep every word of it, and add no physique, build, age, body-type, or skin, flesh, hair, or clothing color words that the description does not give. The only words you may change are the banned faction words (see the rule on those words), which you replace with a plain description of the body.\n${castBody}`
    );
  }
  if (d.scene || d.cast) {
    lines.push(FIDELITY_LINE);
  }
  if (d.notes) {
    lines.push(
      `- Required notes (binding, in the admin's own words; follow them together with the scene and cast, and keep every concrete detail in them in the imagePrompt): ${d.notes}`
    );
  }
  if (d.focus) {
    lines.push(`- Required focus (build the picture around this): ${d.focus}`);
  }
  if (d.style) {
    lines.push(
      `- Required style (binding; no random style direction is dealt this run): ${d.style}\n  Use this as the style, medium, and palette of the imagePrompt, verbatim in substance: carry its named techniques, materials, and colors into the imagePrompt in the same words, and do not swap in, blend with, or soften it with any other style or palette. The "style" and "medium" fields of your JSON must restate it.`
    );
  }
  return `\n${lines.join("\n")}`;
}
