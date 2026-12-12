import { request } from "../http";
import type { BoardSnapshot, Destination, Status, Task, TaskInput } from "./model";

const taskUrl = (taskId: string) => "/tasks/" + encodeURIComponent(taskId);

export const api = {
  list: () => request<BoardSnapshot>("/tasks"),
  create: (data: TaskInput) => request<BoardSnapshot & { created_id: string }>("/tasks", "POST", data),
  update: (id: string, data: TaskInput) => request<BoardSnapshot>(taskUrl(id), "PUT", data),
  move: (id: string, target: Destination) =>
    request<BoardSnapshot>(taskUrl(id) + "/move", "POST", { status: target.status, before_id: target.beforeId }),
  sort: (status: Status) => request<BoardSnapshot>("/columns/" + status + "/sort", "POST"),
  remove: (id: string) => request<BoardSnapshot & { deleted: Task }>(taskUrl(id), "DELETE"),
  restore: (id: string) => request<BoardSnapshot>(taskUrl(id) + "/restore", "POST"),
  importBrowser: (tasks: Task[]) => request<BoardSnapshot & { imported: boolean }>("/import", "POST", { tasks }),
};
