export const columns = [
  { id: "not-started", label: "Not Started" },
  { id: "in-progress", label: "In Progress" },
  { id: "completed", label: "Completed" },
] as const;

export type Status = (typeof columns)[number]["id"];
export type Priority = "" | "low" | "medium" | "high";

export const priorities: Record<Priority, string> = { "": "None", low: "Low", medium: "Medium", high: "High" };
export const tools = ["Figma", "Framer"] as const;
export const legacyLabels: Record<string, string> = { work: "Work", personal: "Personal", home: "Home" };

export type TaskInput = {
  title: string;
  status: Status;
  priority: Priority;
  tags: string[];
};

export type Task = TaskInput & {
  id: string;
  position: number;
  project: string;
  legacy_tag: string;
  created_at: string;
};

export type Destination = { status: Status; beforeId: string | null };
export type BoardSnapshot = { tasks: Task[] };
