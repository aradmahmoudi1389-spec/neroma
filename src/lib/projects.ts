import { INITIAL_FILES, type Files } from "@/lib/studio";
import { cleanExport } from "@/lib/inspect-tagger";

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
export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Project[]) : [];
  } catch {
    return [];
  }
}

function saveProjects(list: Project[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // Storage full or blocked; the project still opens for this visit.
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
