import type { CSSProperties } from "react";
import { legacyLabels, priorities, type Task, type TaskInput } from "./model";

export type CardData = TaskInput & Pick<Task, "id"> & Partial<Pick<Task, "project" | "legacy_tag">>;

const marks: Record<string, number> = { charcoal: 18, violet: 19, bars: 20, orbit: 21, blue: 22, rays: 23, peak: 24 };
const toolMarks: Record<string, number> = { Figma: 25, Framer: 26 };

function Sprite({ index, modifier }: { index: number; modifier: string }) {
  return <i className={"art-icon " + modifier} style={{ "--sprite": index } as CSSProperties} aria-hidden="true" />;
}

export function Tag({ label }: { label: string }) {
  return <span className="tool-tag">
    {Object.hasOwn(toolMarks, label) && <Sprite index={toolMarks[label]} modifier="tag-icon" />}{label}
  </span>;
}

export function TaskMeta({ task }: { task: CardData }) {
  const { project, priority, legacy_tag } = task;
  const labels = [...task.tags];
  if (legacy_tag) labels.push(Object.hasOwn(legacyLabels, legacy_tag) ? legacyLabels[legacy_tag] : legacy_tag);
  const mark = project && project !== "charcoal" && Object.hasOwn(marks, project) ? marks[project] : undefined;
  if (!priority && !labels.length && mark === undefined) return null;
  return <span className="card-tags">
    {mark !== undefined && <Sprite index={mark} modifier="project-icon" />}
    {priority && <span className="priority-tag" data-priority={priority}>
      <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
        <rect x="1" y="8" width="3" height="5" rx="1" />
        <rect x="5.5" y="5" width="3" height="8" rx="1" />
        <rect x="10" y="1" width="3" height="12" rx="1" />
      </svg>
      {priorities[priority]}
    </span>}
    {labels.map((label, index) => <Tag key={index} label={label} />)}
  </span>;
}
