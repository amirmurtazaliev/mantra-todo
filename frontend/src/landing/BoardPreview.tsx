import { useLayoutEffect, useRef, useState } from "react";
import { Board } from "../tasks/Board";
import { columns, type Destination, type Status } from "../tasks/model";
import type { CardData } from "../tasks/TaskMeta";
import { BoardProgress } from "../ui/BoardProgress";
import { Icon } from "../ui/Icon";

const examples: CardData[] = [
  { id: "train", title: "Book the Friday train", status: "not-started", priority: "medium", tags: [] },
  { id: "plants", title: "Water the plants", status: "not-started", priority: "low", tags: [] },
  { id: "homepage", title: "Review homepage", status: "in-progress", priority: "high", tags: ["Figma"] },
  { id: "notes", title: "Write meeting notes", status: "in-progress", priority: "medium", tags: [] },
  { id: "bill", title: "Pay the electricity bill", status: "completed", priority: "high", tags: [] },
  { id: "portfolio", title: "Update portfolio", status: "completed", priority: "low", tags: ["Framer"] },
];

const nextStatus: Record<Status, Status> = {
  "not-started": "in-progress",
  "in-progress": "completed",
  completed: "in-progress",
};

const labelFor = (status: Status) => columns.find((column) => column.id === status)?.label;

export function BoardPreview() {
  const [tasks, setTasks] = useState(examples);
  const [announcement, setAnnouncement] = useState("");

  const focusAfterMove = useRef<string | null>(null);
  useLayoutEffect(() => {
    const id = focusAfterMove.current;
    if (!id) return;
    focusAfterMove.current = null;
    document.querySelector<HTMLButtonElement>(`[data-id="${CSS.escape(id)}"] .task-card`)?.focus();
  }, [tasks]);

  function move(id: string, { status, beforeId }: Destination) {
    const task = tasks.find((entry) => entry.id === id);
    if (!task) return;
    const updated = tasks.filter((entry) => entry.id !== id);
    const index = updated.findIndex((entry) => entry.id === beforeId);
    updated.splice(index < 0 ? updated.length : index, 0, { ...task, status });
    setTasks(updated);
    setAnnouncement(task.title + " moved to " + labelFor(status) + ".");
  }

  return <section id="demo" aria-labelledby="preview-title">
    <div className="board-panel">
      <header className="board-toolbar">
        <h2 id="preview-title"><Icon name="board" size={20} />Demo board</h2>
        <BoardProgress tasks={tasks} />
        <button className="preview-reset" type="button" aria-label="Reset demo" onClick={() => {
          setTasks(examples);
          setAnnouncement("Demo reset.");
        }}>
          <Icon name="reset" size={16} /><span>Reset</span>
        </button>
      </header>
      <Board tasks={tasks} onMove={move} hint={(task) => "Move to " + labelFor(nextStatus[task.status])}
        onSelect={({ id, status }) => {
          focusAfterMove.current = id;
          move(id, { status: nextStatus[status], beforeId: null });
        }} />
    </div>
    <p className="preview-hint">
      <Icon name="pointer" size={16} />
      <span className="drag-hint">Drag cards between columns or click a card to move it.</span>
      <span className="tap-hint">Tap a card to move it.</span>
    </p>
    <p className="sr-only" role="status">{announcement}</p>
  </section>;
}
