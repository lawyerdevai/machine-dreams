/**
 * Directed-mode helpers for murals briefs.
 * Empty / missing scene+cast must be a no-op so Auto briefs stay identical.
 */

/** Max length of the Directed Style field (admin form + API). */
export const DIRECTED_STYLE_MAX = 600;

export type MuralDirection = {
  scene?: string;
  cast?: string;
  /**
   * Binding style/medium/palette in the admin's own words. When set, the random
   * style lane (v2) or style mix dials (v3) are skipped for the run.
   */
  style?: string;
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

/** Trim and drop empties; returns undefined when scene, cast, and style are all blank. */
export function normalizeDirection(
  direction?: MuralDirection | null
): MuralDirection | undefined {
  if (!direction) return undefined;
  const scene =
    typeof direction.scene === "string" ? direction.scene.trim() : "";
  const cast = typeof direction.cast === "string" ? direction.cast.trim() : "";
  const style =
    typeof direction.style === "string" ? direction.style.trim() : "";
  if (!scene && !cast && !style) return undefined;
  return {
    ...(scene ? { scene } : {}),
    ...(cast ? { cast } : {}),
    ...(style ? { style } : {}),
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

function bindingHeaderWithStyle(d: MuralDirection): string {
  const parts = [d.scene ? "scene" : "", d.cast ? "cast" : "", "style"].filter(
    Boolean
  );
  const list =
    parts.length === 1
      ? parts[0]!
      : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  const keep =
    d.scene || d.cast
      ? " Do not substitute, add, or drop the named characters or the required event, and do not replace the style."
      : " Do not replace the style.";
  return `- BINDING DIRECTION (requirements, not suggestions). The ${list} below ${
    parts.length === 1 ? "is a binding requirement" : "are binding requirements"
  } for the picture.${keep} Composition and texture remain free to choose.`;
}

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
    d.style
      ? bindingHeaderWithStyle(d)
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
  if (d.style) {
    lines.push(
      `- Required style (binding; no random style direction is dealt this run): ${d.style}\n  Use this as the style, medium, and palette of the imagePrompt, verbatim in substance: carry its named techniques, materials, and colors into the imagePrompt in the same words, and do not swap in, blend with, or soften it with any other style or palette. The "style" and "medium" fields of your JSON must restate it.`
    );
  }
  return `\n${lines.join("\n")}`;
}

/**
 * Optional Animation-ready rules. Returns "" when off/falsy so Auto briefs stay
 * byte-identical to the default path (see prove-murals-brief-unchanged).
 */
export function animationReadySection(animationReady?: boolean): string {
  if (!animationReady) return "";
  return `
- ANIMATION-READY COMPOSITION (binding for this run): This still will be turned into a short looping clip by an image-to-video model, so design it for that. (1) Decide up front which one or two elements will move (for example sky, light, a beam, water, wind) and place them in a clear, uncluttered region separated from the figures. (2) Everything else holds still: figures are strong, clean silhouettes with crisp edges, not overlapping each other or the moving element, with no glow or haze washing over them. (3) Use a flat, poster-like rendering: bold simple shapes, a limited palette, minimal fine texture or tiny detail in the motion regions, and no dense overlapping crowds (a crowd works only as simple silhouettes). (4) Compose so the frame can return cleanly to its starting state: the moving element can pulse, switch on and off, or drift out and back. (5) No motion blur, speed lines or text baked into the image. Bake this into the imagePrompt.`;
}

/** Extra JSON field for Claude when Animation-ready is on; empty string when off. */
export function animationReadyJsonField(animationReady?: boolean): string {
  if (!animationReady) return "";
  return `, "motionBrief": "2-4 short sentences covering what should move, what must stay frozen, and how a short clip should loop, followed by one final sentence written as a prompt for an image-to-video model"`;
}
