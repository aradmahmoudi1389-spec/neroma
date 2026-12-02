/**
 * Preview-only tagging. These helpers never change the stored project code:
 * tags are added to a copy used for rendering, and cleanExport removes them again.
 */

export const LOC_ATTR = "data-neroma-loc";

const TAGS = ["section", "header", "footer", "div", "button", "h1", "h2", "p", "a", "form", "input"];
const OPEN_RE = new RegExp(`<(${TAGS.join("|")})(?=[\\s/>])`, "g");
const LOC_STRIP_RE = /\s+data-neroma-loc="[^"]*"/g;

/** Adds data-neroma-loc="file:line" to opening tags of selected elements. Line numbers are 1-based. */
export function injectInspectTags(code: string, filename: string): string {
  return code
    .split("\n")
    .map((line, i) => line.replace(OPEN_RE, (_m, tag: string) => `<${tag} ${LOC_ATTR}="${filename}:${i + 1}"`))
    .join("\n");
}

export type Slice = { text: string; from: number; to: number };

/**
 * Returns the lines around a 1-based line number (padding lines above and below).
 * `from` and `to` are 1-based and inclusive, so the caller can replace exactly that range.
 */
export function extractTargetSlice(code: string, line: number, padding = 12): Slice {
  const lines = code.split("\n");
  const start = Math.max(0, line - 1 - padding);
  const end = Math.min(lines.length, line + padding);
  return { text: lines.slice(start, end).join("\n"), from: start + 1, to: end };
}

/** Replaces the lines from..to (1-based, inclusive) with new content. */
export function replaceSlice(code: string, slice: { from: number; to: number }, replacement: string): string {
  const lines = code.split("\n");
  const before = lines.slice(0, slice.from - 1);
  const after = lines.slice(slice.to);
  return [...before, ...replacement.replace(/\n$/, "").split("\n"), ...after].join("\n");
}

/** Removes preview-only attributes before saving, downloading or exporting. */
export function cleanExport(code: string): string {
  return code.replace(LOC_STRIP_RE, "");
}
