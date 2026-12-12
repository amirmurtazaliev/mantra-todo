import { columns, priorities, type Priority, type Status, type Task } from "./model";

const marker = "mantra.tasks.imported";
const storageKeys = ["mantra.tasks.v2", "mantra.tasks.v1", "v-plane.tasks.v1"];
const oldColumns: Record<string, Status> = {
  backlog: "not-started", todo: "not-started", review: "in-progress", completed: "completed",
};

type LegacyTask = {
  id?: unknown; title?: unknown; column?: unknown; done?: unknown; tag?: unknown;
  legacyTag?: unknown; priority?: unknown; tags?: unknown; project?: unknown;
  position?: unknown; createdAt?: unknown;
};

function isStatus(value: unknown): value is Status {
  return columns.some((column) => column.id === value);
}

function asTask(row: LegacyTask, source: string, index: number): Task | null {
  if (typeof row.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(row.id) || typeof row.title !== "string") return null;
  const title = row.title.trim();
  if (!title || title.length > 200) return null;
  const oldColumn = typeof row.column === "string" ? row.column : "";
  let status: Status;
  if (source === storageKeys[2]) status = row.done === true ? "completed" : "not-started";
  else if (source === storageKeys[1] && Object.hasOwn(oldColumns, oldColumn)) status = oldColumns[oldColumn];
  else if (isStatus(row.column)) status = row.column;
  else return null;

  const date = new Date(typeof row.createdAt === "number" ? row.createdAt : Date.now());
  const tag = row.legacyTag ?? row.tag;
  return {
    id: row.id,
    title,
    status,
    position: typeof row.position === "number" && Number.isSafeInteger(row.position) && row.position >= 0 ? row.position : index,
    priority: typeof row.priority === "string" && Object.hasOwn(priorities, row.priority) ? row.priority as Priority : "",
    tags: Array.isArray(row.tags) ? row.tags
      .filter((entry): entry is string => typeof entry === "string" && Boolean(entry.trim()) && entry.length <= 50)
      .slice(0, 12) : [],
    project: typeof row.project === "string" && row.project ? row.project.slice(0, 50) : "charcoal",
    legacy_tag: typeof tag === "string" ? tag.slice(0, 50) : "",
    created_at: Number.isFinite(date.getTime()) ? date.toISOString() : new Date().toISOString(),
  };
}

export function readLegacyBoard(): Task[] | null {
  try {
    if (localStorage.getItem(marker)) return null;
    for (const key of storageKeys) {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      const rows = parsed.filter((row): row is LegacyTask => Boolean(row) && typeof row === "object");
      const ordered = key === storageKeys[1]
        ? Object.keys(oldColumns).flatMap((column) => rows.filter((row) => row.column === column)
          .sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0)))
        : rows;
      const tasks = ordered.flatMap((row, index) => {
        const task = asTask(row, key, index);
        if (!task) return [];
        return [key === storageKeys[1] ? { ...task, position: index } : task];
      });
      return tasks.length || !parsed.length ? tasks : null;
    }
  } catch {
    // The existing browser data stays intact if local storage is unavailable or invalid.
  }
  return null;
}

export function markImported(): void {
  try { localStorage.setItem(marker, "true"); } catch { /* The server has already saved the tasks. */ }
}
