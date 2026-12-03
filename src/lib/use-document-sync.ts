"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { DocumentSync, type DocState } from "@/lib/document-sync";
import { apiRequest } from "@/lib/api-client";

/**
 * Connects a project's DocumentSync to React. Callers must remount per project (for example with
 * `key={projectId}`), because the controller is created once per mount.
 */
export function useDocumentSync(projectId: string): { state: DocState; sync: DocumentSync } {
  const [sync] = useState(() => new DocumentSync(projectId, { request: apiRequest }));
  const state = useSyncExternalStore(sync.subscribe, sync.getState, sync.getState);

  useEffect(() => {
    void sync.load();
    return () => sync.dispose();
  }, [sync]);

  useEffect(() => {
    // Back online: retry a save that failed while offline.
    const onOnline = () => {
      if (sync.getState().status === "offline") sync.retry();
    };
    // Tab hidden or closing: push pending edits now instead of waiting for the debounce.
    const onHidden = () => {
      if (document.visibilityState === "hidden" && sync.getState().unsaved) void sync.saveNow();
    };
    // Warn before leaving with edits the server has not confirmed.
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (sync.getState().unsaved) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [sync]);

  return { state, sync };
}
