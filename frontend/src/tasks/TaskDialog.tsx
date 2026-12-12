import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "../ui/Icon";
import { Tag } from "./TaskMeta";
import "./editor.css";
import { columns, priorities, tools, type Priority, type Status, type Task, type TaskInput } from "./model";

type Props = {
  task: Task | null;
  status: Status;
  busy: boolean;
  error: string;
  onSave: (input: TaskInput) => void;
  onClose: () => void;
  onDelete: () => void;
};

export function TaskDialog({ task, status, busy, error, onSave, onClose, onDelete }: Props) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [current, setCurrent] = useState(status);
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "");
  const [tags, setTags] = useState(task?.tags ?? []);
  const [invalid, setInvalid] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const completed = current === "completed";

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    input.current?.select();
    return () => { if (element.open) element.close(); };
  }, []);

  function submit(event: FormEvent | null, destination: Status) {
    event?.preventDefault();
    if (busy) return;
    const value = title.trim();
    if (!value) {
      setInvalid(true);
      input.current?.focus();
      return;
    }
    onSave({ title: value, status: destination, priority, tags });
  }

  return <dialog className="editor" ref={dialog} aria-labelledby="editor-heading" onCancel={(event) => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <form noValidate onSubmit={(event) => submit(event, current)}>
      <div className="editor-heading">
        <h2 id="editor-heading">{task ? "Edit task" : "Add task"}</h2>
        <button type="button" className="icon-button" aria-label="Close task form" disabled={busy} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <label className="field-label" htmlFor="task-title">Title</label>
      <input ref={input} className="field-control" id="task-title" placeholder="What needs doing?" type="text" required maxLength={200} autoComplete="off" autoFocus
        disabled={busy} value={title} aria-invalid={invalid || undefined} aria-describedby={invalid ? "title-error" : undefined}
        onChange={(event) => { setTitle(event.target.value); setInvalid(false); }} />
      {invalid && <p className="field-error" role="alert" id="title-error">Enter a task title.</p>}
      <div className="editor-fields">
        <div>
          <label className="field-label" htmlFor="task-status">{task ? "Move to" : "Column"}</label>
          <select className="field-control" id="task-status" value={current} disabled={busy}
            onChange={(event) => setCurrent(event.target.value as Status)}>
            {columns.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="task-priority">Priority</label>
          <select className="field-control" id="task-priority" value={priority} disabled={busy}
            onChange={(event) => setPriority(event.target.value as Priority)}>
            {Object.entries(priorities).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
      </div>
      <fieldset className="tool-fields" disabled={busy}>
        <legend className="field-label">Tools</legend>
        {tools.map((label) => <label key={label}>
          <input type="checkbox" checked={tags.includes(label)}
            onChange={(event) => setTags(event.target.checked ? [...tags, label] : tags.filter((tag) => tag !== label))} />
          <Tag label={label} />
        </label>)}
      </fieldset>
      {task && <div className="editor-task-actions">
        <button type="button" className="secondary-button" disabled={busy}
          onClick={() => submit(null, completed ? "in-progress" : "completed")}>{completed ? "Reopen task" : "Mark complete"}</button>
        <button type="button" className="danger-button" disabled={busy} onClick={onDelete}>Delete task</button>
      </div>}
      {error && <p className="field-error" role="alert">{error}</p>}
      <footer className="editor-footer">
        <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="submit" className="primary-button" disabled={busy}>{task ? "Save changes" : "Add task"}</button>
      </footer>
    </form>
  </dialog>;
}
