import { useMemo } from "react";
import { INITIAL_FILES, type Files } from "@/lib/studio";
import { cleanExport } from "@/lib/inspect-tagger";
import { getLocal, setLocal, useLocal } from "@/lib/client-state";

export type Space = "general" | "build" | "crm";

export type Project = {
  id: string;
  name: string;
  space: Space;
  updated: number;
  files: Files;
};

const KEY = "neroma-projects";

/** Projects are kept in this browser only (localStorage). Nothing is stored on a server yet. */
export function parseProjects(raw: string | null): Project[] {
  if (!raw) return [];
  try {
    return JSON.parse(raw) as Project[];
  } catch {
    return [];
  }
}

export function loadProjects(): Project[] {
  return parseProjects(getLocal(KEY));
}

/** Reactive list: re-renders whenever projects are created or deleted. */
export function useProjects(): Project[] {
  const raw = useLocal(KEY);
  return useMemo(() => parseProjects(raw), [raw]);
}

function saveProjects(list: Project[]) {
  try {
    setLocal(KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // Serialization failed; nothing else to do here.
  }
}

export function findProject(id: string): Project | undefined {
  return loadProjects().find((p) => p.id === id);
}

export function createProject(name: string, space: Space): Project {
  const p: Project = {
    id: `p${Date.now().toString(36)}`,
    name: name.trim().slice(0, 40) || "پروژه بی‌نام",
    space,
    updated: Date.now(),
    files: INITIAL_FILES,
  };
  saveProjects([p, ...loadProjects()]);
  return p;
}

export function deleteProject(id: string) {
  saveProjects(loadProjects().filter((p) => p.id !== id));
}

export function bundleFiles(p: Project): string {
  const clean: Record<string, string> = {};
  for (const [name, code] of Object.entries(p.files)) clean[name] = cleanExport(code);
  return JSON.stringify({ name: p.name, files: clean }, null, 2);
}
