// Input validation shared by API routes. Every value that reaches the database passes through here.

export const MAX_FILES_PER_PROJECT = 100;
export const MAX_FILE_BYTES = 200_000;
export const MAX_PROJECT_NAME = 60;
export const MAX_VERSIONS = 50;

const PATH_RE = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;

export function isValidPath(p: unknown): boolean {
  return typeof p === "string" && p.length > 0 && p.length <= 200 && PATH_RE.test(p) && !p.split("/").includes("..");
}

export function isValidFileContent(c: unknown): c is string {
  return typeof c === "string" && Buffer.byteLength(c, "utf8") <= MAX_FILE_BYTES;
}

export function parseSpace(v: unknown): "general" | "build" | "crm" | null {
  return v === "general" || v === "build" || v === "crm" ? v : null;
}

export function parseProjectName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s.length >= 1 && s.length <= MAX_PROJECT_NAME ? s : null;
}

/** Validates a files map. Returns a list of problems (empty when valid). */
export function validateFiles(files: unknown): string[] {
  if (!files || typeof files !== "object" || Array.isArray(files)) return ["files باید یک شیء باشد."];
  const entries = Object.entries(files as Record<string, unknown>);
  if (entries.length > MAX_FILES_PER_PROJECT) return [`حداکثر ${MAX_FILES_PER_PROJECT} فایل مجاز است.`];
  const problems: string[] = [];
  for (const [path, content] of entries) {
    if (!isValidPath(path)) problems.push(`مسیر نامعتبر: ${path.slice(0, 80)}`);
    if (!isValidFileContent(content)) problems.push(`محتوای نامعتبر یا بزرگ‌تر از حد: ${path.slice(0, 80)}`);
  }
  return problems;
}
