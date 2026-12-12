import type { Status } from "../tasks/model";

export function BoardProgress({ tasks }: { tasks: { status: Status }[] }) {
  const completed = tasks.filter((task) => task.status === "completed").length;
  return <span className="board-progress">
    <progress aria-hidden="true" max={tasks.length || 1} value={completed} />
    {completed} of {tasks.length} done
  </span>;
}
