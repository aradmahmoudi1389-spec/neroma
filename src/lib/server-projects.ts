"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest, type ApiResult } from "@/lib/api-client";
import type { Files } from "@/lib/document-sync";
import { loadProjects as loadLocalProjects } from "@/lib/projects";

export type Space = "general" | "build" | "crm";

export type ProjectItem = {
  id: string;
  name: string;
  space: Space;
  updatedAt: string;
  role: "owner" | "editor" | "viewer";
};

export type ProjectsListState = {
  status: "loading" | "ready" | "anonymous" | "error";
  projects: ProjectItem[];
  message: string;
  reload: () => void;
};

/** Project list for the signed-in user, from the server. */
export function useServerProjects(): ProjectsListState {
  const [status, setStatus] = useState<ProjectsListState["status"]>("loading");
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<{ projects: ProjectItem[] }>("/api/projects", { signal: controller.signal }).then((r) => {
      if (controller.signal.aborted) return;
      if (r.ok) {
        setProjects(r.data.projects);
        setMessage("");
        setStatus("ready");
      } else if (r.status === 401) {
        setStatus("anonymous");
      } else {
        setMessage(r.message);
        setStatus("error");
      }
    });
    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  return { status, projects, message, reload };
}

export function createServerProject(input: {
  name: string;
  space: Space;
  files: Files;
  localId?: string;
}): Promise<ApiResult<{ id: string; created: boolean }>> {
  return apiRequest<{ id: string; created: boolean }>("/api/projects", { body: input });
}

export function renameServerProject(id: string, name: string): Promise<ApiResult<{ ok: boolean }>> {
  return apiRequest<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}`, { method: "PATCH", body: { name } });
}

export function deleteServerProject(id: string): Promise<ApiResult<{ ok: boolean }>> {
  return apiRequest<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export type VersionItem = { number: number; label: string | null; createdAt: string };

export async function listVersions(id: string): Promise<ApiResult<{ versions: VersionItem[] }>> {
  return apiRequest<{ versions: VersionItem[] }>(`/api/projects/${encodeURIComponent(id)}/versions`);
}

/** Restores version `number` as a new version (history is kept). The caller should reload the document. */
export function restoreServerVersion(id: string, number: number): Promise<ApiResult<unknown>> {
  return apiRequest(`/api/projects/${encodeURIComponent(id)}/versions/${number}/restore`, { method: "POST" });
}

/**
 * Copies projects saved in this browser (before accounts existed) into the signed-in account. Runs only when
 * the user asks for it. Each copy is keyed by the old local id, so running it again cannot duplicate a project.
 * The local copies are kept; nothing is deleted here.
 */
export async function importLocalProjects(): Promise<{ imported: number; failed: { name: string; reason: string }[] }> {
  const local = loadLocalProjects();
  let imported = 0;
  const failed: { name: string; reason: string }[] = [];
  for (const p of local) {
    const r = await createServerProject({ name: p.name, space: p.space, files: p.files, localId: p.id });
    if (r.ok) imported += 1;
    else failed.push({ name: p.name, reason: r.message });
  }
  return { imported, failed };
}

/** Local projects that have not been copied to an account yet (count only, for the banner). */
export function localProjectCount(): number {
  return loadLocalProjects().length;
}
