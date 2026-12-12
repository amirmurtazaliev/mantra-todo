import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../http";
import { api } from "./api";
import { markImported, readLegacyBoard } from "./legacy";
import type { BoardSnapshot, Task } from "./model";

const message = (error: unknown) => error instanceof Error ? error.message : "The board could not be updated.";

export function useBoard(onSessionExpired: () => void) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [previous, setPrevious] = useState(readLegacyBoard);
  const requestInFlight = useRef(false);

  const load = useCallback(async () => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const snapshot = await api.list();
      setTasks(snapshot.tasks);
      setReady(true);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
      else setError(message(failure));
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }, [onSessionExpired]);

  useEffect(() => { void load(); }, [load]);

  async function mutate<T extends BoardSnapshot>(operation: () => Promise<T>): Promise<T | null> {
    if (requestInFlight.current) return null;
    requestInFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const snapshot = await operation();
      setTasks(snapshot.tasks);
      return snapshot;
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired();
      else setError(message(failure));
      return null;
    } finally {
      requestInFlight.current = false;
      setBusy(false);
    }
  }

  async function importPrevious() {
    if (!previous?.length) return;
    const snapshot = await mutate(() => api.importBrowser(previous));
    if (snapshot?.imported) {
      markImported();
      setPrevious(null);
    } else if (snapshot) {
      setError("Browser tasks can only be imported into a new board.");
    }
  }

  return {
    tasks, ready, busy, error, load, mutate, importPrevious,
    canImport: Boolean(previous?.length) && tasks.length === 0, clearError: () => setError(""),
  };
}
