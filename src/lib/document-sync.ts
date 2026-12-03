import type { ApiResult } from "./api-client";

/**
 * Keeps one project's files in step with the server. Framework-free so the persistence rules can be
 * tested with a fake `request`.
 *
 * Rules:
 * - Edits are kept locally at once and saved after a short pause (debounce). Only one save is in flight.
 * - Each save sends the revision from the last successful read or save. If the project changed on the
 *   server since (another tab or another member), the server refuses with 409 and nothing is written.
 * - A failed save is retried with backoff for network errors, 429 and 5xx. Retrying is safe: if an earlier
 *   attempt actually landed (its response was lost), the 409 check compares content and adopts the
 *   server revision instead of reporting a false conflict.
 * - Nothing is marked saved until the server has confirmed it.
 */

export type Files = Record<string, string>;

export type ProjectInfo = { id: string; name: string; space: string; role: string; updatedAt: string };

export type SyncStatus =
  | "loading"
  | "idle"
  | "dirty"
  | "saving"
  | "retrying"
  | "saved"
  | "offline"
  | "conflict"
  | "error"
  | "missing"
  | "load_error";

export type DocState = {
  status: SyncStatus;
  project: ProjectInfo | null;
  files: Files;
  /** Revision the server last confirmed. Sent with every save. */
  revision: string | null;
  /** Revision reported by the server with a conflict. */
  conflictRevision: string | null;
  message: string;
  /** Local edits not yet confirmed by the server. */
  unsaved: boolean;
};

export type RequestFn = <T>(path: string, init?: { method?: string; body?: unknown }) => Promise<ApiResult<T>>;

export type SyncOptions = {
  /** Transport. The React hook passes the real API client; tests pass a fake. */
  request: RequestFn;
  debounceMs?: number;
  retryDelaysMs?: number[];
};

type FilesResponse = { files: Files; revision: string | null };
type ProjectResponse = { project: ProjectInfo; files: Files; revision: string | null };
type SaveResponse = { changed: boolean; version: number | null; revision: string };

export const DEFAULT_DEBOUNCE_MS = 1200;
export const DEFAULT_RETRY_DELAYS_MS = [2000, 4000, 8000];

export function sameFiles(a: Files, b: Files): boolean {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && b[k] === a[k]);
}

export class DocumentSync {
  private state: DocState;
  private readonly listeners = new Set<() => void>();
  private readonly request: RequestFn;
  private readonly projectId: string;
  private readonly debounceMs: number;
  private readonly retryDelaysMs: number[];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private saving = false;
  private disposed = false;
  private retryCount = 0;
  /** Counts user edits. A save is complete when the count it sent is still the latest. */
  private editCount = 0;
  private confirmedEditCount = 0;
  private loadSeq = 0;

  constructor(projectId: string, options: SyncOptions) {
    this.projectId = projectId;
    this.request = options.request;
    this.debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
    this.retryDelaysMs = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
    this.state = {
      status: "loading",
      project: null,
      files: {},
      revision: null,
      conflictRevision: null,
      message: "",
      unsaved: false,
    };
  }

  getState = (): DocState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<DocState>) {
    this.state = { ...this.state, ...patch, unsaved: this.editCount !== this.confirmedEditCount };
    for (const l of this.listeners) l();
  }

  /** Reads the project and its files. Replaces local state; no unsaved edits exist yet at this point. */
  async load(): Promise<void> {
    this.disposed = false;
    // Only the most recent load may apply its answer. Development-mode effects can start two loads, and a
    // late answer from the older one must not replace edits made after the newer one finished.
    const seq = ++this.loadSeq;
    this.set({ status: "loading", message: "" });
    const r = await this.request<ProjectResponse>(`/api/projects/${encodeURIComponent(this.projectId)}`);
    if (this.disposed || seq !== this.loadSeq) return;
    if (!r.ok) {
      this.set(r.status === 404 ? { status: "missing", message: r.message } : { status: "load_error", message: r.message });
      return;
    }
    this.editCount = 0;
    this.confirmedEditCount = 0;
    this.retryCount = 0;
    this.set({
      status: "idle",
      project: r.data.project,
      files: r.data.files,
      revision: r.data.revision,
      conflictRevision: null,
      message: "",
    });
  }

  /** Records a user edit and schedules a save. Edits are kept even while a conflict is open. */
  edit(next: Files): void {
    if (this.state.status === "missing" || this.state.status === "loading") return;
    this.editCount += 1;
    const status: SyncStatus = this.state.status === "conflict" ? "conflict" : "dirty";
    this.set({ files: next, status });
    if (status === "dirty") this.scheduleSave(this.debounceMs);
  }

  /** Saves now if there is anything unsaved. Resolves when this attempt (and any retry it schedules) is done. */
  async saveNow(): Promise<void> {
    if (this.disposed || this.saving) return;
    if (this.editCount === this.confirmedEditCount) return;
    if (this.state.status === "conflict" || this.state.status === "missing" || this.state.status === "load_error") return;
    if (this.state.status === "loading") return;
    this.clearTimer();

    this.saving = true;
    const sentCount = this.editCount;
    const sentFiles = this.state.files;
    const sentRevision = this.state.revision;
    this.set({ status: "saving", message: "" });

    const r = await this.request<SaveResponse>(`/api/projects/${encodeURIComponent(this.projectId)}/files`, {
      method: "PUT",
      body: sentRevision === null ? { files: sentFiles } : { files: sentFiles, expectedRevision: sentRevision },
    });
    this.saving = false;
    if (this.disposed) return;

    if (r.ok) {
      this.retryCount = 0;
      this.confirmedEditCount = Math.max(this.confirmedEditCount, sentCount);
      this.set({ revision: r.data.revision, status: "saved", message: "" });
      this.afterSave();
      return;
    }

    if (r.status === 409) {
      await this.resolveConflict(sentFiles, sentCount, r.data);
      return;
    }

    if (this.isRetryable(r)) {
      this.failOrRetry(r.message, r.status === 0 ? "offline" : "error");
      return;
    }

    // Permission, validation, or session problems: retrying cannot help.
    this.set({ status: "error", message: r.message });
  }

  /** Called by the UI after a failure, or when the browser comes back online. */
  retry(): void {
    this.retryCount = 0;
    void this.saveNow();
  }

  /** Discards local unsaved edits and takes the server's current files. */
  async reload(): Promise<void> {
    const r = await this.request<FilesResponse>(`/api/projects/${encodeURIComponent(this.projectId)}/files`);
    if (this.disposed) return;
    if (!r.ok) {
      this.set({ status: r.status === 404 ? "missing" : "error", message: r.message });
      return;
    }
    this.confirmedEditCount = this.editCount;
    this.retryCount = 0;
    this.set({ files: r.data.files, revision: r.data.revision, conflictRevision: null, status: "idle", message: "" });
  }

  /** Keeps local edits and overwrites the server copy, based on its current revision. */
  overwrite(): void {
    if (this.state.status !== "conflict") return;
    const revision = this.state.conflictRevision;
    this.set({ revision, conflictRevision: null, status: "dirty", message: "" });
    if (this.editCount === this.confirmedEditCount) this.editCount += 1;
    void this.saveNow();
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
    this.listeners.clear();
  }

  private async resolveConflict(sentFiles: Files, sentCount: number, body: unknown): Promise<void> {
    const serverRevision = (body as { revision?: unknown } | null)?.revision;
    // Ambiguous case: an earlier attempt may have landed. If the server already holds exactly these files, adopt it.
    const latest = await this.request<FilesResponse>(`/api/projects/${encodeURIComponent(this.projectId)}/files`);
    if (this.disposed) return;
    if (latest.ok && sameFiles(latest.data.files, sentFiles)) {
      this.retryCount = 0;
      this.confirmedEditCount = Math.max(this.confirmedEditCount, sentCount);
      this.set({ revision: latest.data.revision, status: "saved", message: "" });
      this.afterSave();
      return;
    }
    this.set({
      status: "conflict",
      conflictRevision: typeof serverRevision === "string" ? serverRevision : latest.ok ? latest.data.revision : null,
      message: "این پروژه در جای دیگری تغییر کرده است. می‌توانی نسخه‌ی سرور را بارگذاری کنی یا تغییرات خودت را روی آن بنویسی.",
    });
  }

  private afterSave() {
    if (this.editCount !== this.confirmedEditCount) {
      this.set({ status: "dirty" });
      this.scheduleSave(this.debounceMs);
    }
  }

  private isRetryable(r: Extract<ApiResult<unknown>, { ok: false }>): boolean {
    return r.status === 0 || r.status === 429 || r.status >= 500;
  }

  private failOrRetry(message: string, failStatus: "offline" | "error") {
    if (this.retryCount < this.retryDelaysMs.length) {
      const delay = this.retryDelaysMs[this.retryCount];
      this.retryCount += 1;
      this.set({ status: "retrying", message: `${message} تلاش دوباره…` });
      this.clearTimer();
      this.timer = setTimeout(() => void this.saveNow(), delay);
      return;
    }
    this.set({ status: failStatus, message: `${message} با دکمه‌ی تلاش دوباره ذخیره کن.` });
  }

  private scheduleSave(delay: number) {
    this.clearTimer();
    this.timer = setTimeout(() => void this.saveNow(), delay);
  }

  private clearTimer() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
