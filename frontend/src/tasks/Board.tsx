import { useRef, useState, type DragEvent } from "react";
import { Icon } from "../ui/Icon";
import { ColumnMenu } from "./ColumnMenu";
import { TaskMeta, type CardData } from "./TaskMeta";
import { columns, type Destination, type Status } from "./model";
import "./board.css";

type BoardProps<T extends CardData> = {
  tasks: T[];
  busy?: boolean;
  onSelect: (task: T, trigger: HTMLButtonElement) => void;
  onMove: (id: string, target: Destination) => void;
  hint?: (task: T) => string;
  controls?: {
    onAdd: (status: Status, trigger: HTMLElement) => void;
    onSort: (status: Status) => void;
  };
};

export function Board<T extends CardData>({ tasks, busy = false, onSelect, onMove, hint, controls }: BoardProps<T>) {
  const Heading = controls ? "h2" : "h3";
  const dragged = useRef<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [destination, setDestination] = useState<Destination | null>(null);

  function resetDrag() {
    dragged.current = null;
    setDraggedId(null);
    setDestination(null);
  }

  function findDestination(event: DragEvent<HTMLElement>, status: Status): Destination {
    const cards = event.currentTarget.querySelectorAll<HTMLLIElement>(".task-slot");
    for (const card of cards) {
      if (card.dataset.id === dragged.current) continue;
      const rect = card.getBoundingClientRect();
      if (event.clientY < rect.top + rect.height / 2) return { status, beforeId: card.dataset.id ?? null };
    }
    return { status, beforeId: null };
  }

  return (
    <div className="board-columns" onDragOver={(event) => {
      if (!dragged.current || busy) return;
      const { clientY } = event;
      if (clientY < 40) window.scrollBy(0, -12);
      else if (clientY > window.innerHeight - 40) window.scrollBy(0, 12);
    }}>
      {columns.map(({ id, label }) => {
        const cards = tasks.filter((task) => task.status === id);
        const isTarget = destination?.status === id;
        const last = cards.filter((task) => task.id !== draggedId).at(-1)?.id;
        return <section key={id} className="board-lane" data-drop={isTarget && !cards.length || undefined}
          data-column={id} aria-labelledby={"column-" + id}
          onDragOver={(event) => {
            if (!dragged.current || busy) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            const next = findDestination(event, id);
            setDestination((old) => old?.status === next.status && old.beforeId === next.beforeId ? old : next);
          }}
          onDrop={(event) => {
            if (!dragged.current || busy) return;
            event.preventDefault();
            const taskId = dragged.current;
            const target = findDestination(event, id);
            resetDrag();
            onMove(taskId, target);
          }}>
          <header className="board-lane-heading">
            <Icon name={id} size={19} />
            <Heading id={"column-" + id}>{label}</Heading>
            <span className="board-lane-count">{cards.length}</span>
            {controls && cards.length > 0 && <>
              <ColumnMenu label={label} busy={busy} add={(trigger) => controls.onAdd(id, trigger)} sort={() => controls.onSort(id)} />
              <button type="button" className="icon-button lane-add" aria-label={"Add task to " + label}
                disabled={busy} onClick={(event) => controls.onAdd(id, event.currentTarget)}>
                <Icon name="plus" />
              </button>
            </>}
          </header>
          <ul className="board-list">
            {cards.map((task) => {
              const state = task.id === draggedId ? " is-dragging" :
                isTarget && destination.beforeId === task.id ? " drop-before" :
                isTarget && destination.beforeId === null && task.id === last ? " drop-end" : "";
              return <li key={task.id} className={"task-slot" + state} data-id={task.id}>
                <button type="button" className="task-card" disabled={busy} draggable={!busy}
                  onClick={(event) => onSelect(task, event.currentTarget)}
                  onDragEnd={resetDrag} onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", task.id);
                    event.dataTransfer.effectAllowed = "move";
                    dragged.current = task.id;
                    setDraggedId(task.id);
                  }}>
                  <span className="task-title">{task.title}</span>
                  <TaskMeta task={task} />
                  <Icon name="grip" size={17} />
                  {hint && <span className="sr-only">{hint(task)}</span>}
                </button>
              </li>;
            })}
            {!cards.length && <li className="board-empty">
              {controls ? <button className="lane-add" type="button" aria-label={"Add task to " + label}
                  disabled={busy} onClick={(event) => controls.onAdd(id, event.currentTarget)}>
                <Icon name="plus" /> Add task
              </button> : "Drop a card here"}
            </li>}
          </ul>
        </section>;
      })}
    </div>
  );
}
