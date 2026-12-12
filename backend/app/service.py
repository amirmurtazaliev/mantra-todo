from collections.abc import Callable
from datetime import UTC, datetime
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Account, Task
from .schemas import BoardRead, CreateResult, DeleteResult, ImportResult, MoveTask, STATUSES, Status, TaskInput, TaskRead


class TaskMissing(Exception):
    pass


class InvalidDestination(Exception):
    pass


class TaskBoard:
    def __init__(self, session: Session, owner_id: UUID):
        self.session = session
        self.owner_id = owner_id

    def _lock_board(self) -> Account:
        # Serialize writes to this board while owners of other boards remain independent.
        return self.session.scalars(select(Account).where(Account.id == self.owner_id).with_for_update()).one()

    def _groups(self) -> dict[str, list[Task]]:
        groups: dict[str, list[Task]] = {status: [] for status in STATUSES}
        ordered = select(Task).where(Task.owner_id == self.owner_id, Task.deleted_at.is_(None)).order_by(Task.position, Task.id)
        for task in self.session.scalars(ordered):
            groups[task.status].append(task)
        return groups

    @staticmethod
    def _tasks(groups: dict[str, list[Task]]) -> list[TaskRead]:
        return [TaskRead.model_validate(task) for lane in groups.values() for task in lane]

    @staticmethod
    def _find(groups: dict[str, list[Task]], task_id: str) -> Task:
        for lane in groups.values():
            for task in lane:
                if task.id == task_id:
                    return task
        raise TaskMissing

    def read(self) -> BoardRead:
        return BoardRead(tasks=self._tasks(self._groups()))

    def _mutate(self, action: Callable[[dict[str, list[Task]]], TaskRead | None]) -> tuple[list[TaskRead], TaskRead | None]:
        with self.session.begin():
            state = self._lock_board()
            groups = self._groups()
            result = action(groups)
            for lane in groups.values():
                for position, task in enumerate(lane):
                    task.position = position
            state.board_initialized = True
            return self._tasks(groups), result

    def create(self, data: TaskInput) -> CreateResult:
        task_id = str(uuid4())

        def add(groups: dict[str, list[Task]]) -> None:
            task = Task(owner_id=self.owner_id, id=task_id, **data.model_dump(), project="charcoal", legacy_tag="", created_at=datetime.now(UTC))
            self.session.add(task)
            groups[task.status].append(task)

        return CreateResult(tasks=self._mutate(add)[0], created_id=task_id)

    def update(self, task_id: str, data: TaskInput) -> BoardRead:
        def edit(groups: dict[str, list[Task]]) -> None:
            task = self._find(groups, task_id)
            if task.status != data.status:
                groups[task.status].remove(task)
                groups[data.status].append(task)
            task.title, task.status, task.priority, task.tags = data.title, data.status, data.priority, data.tags

        return BoardRead(tasks=self._mutate(edit)[0])

    def move(self, task_id: str, data: MoveTask) -> BoardRead:
        def reorder(groups: dict[str, list[Task]]) -> None:
            task = self._find(groups, task_id)
            if data.before_id == task_id and data.status == task.status:
                return
            groups[task.status].remove(task)
            target = groups[data.status]
            position = len(target)
            if data.before_id is not None:
                position = next((index for index, item in enumerate(target) if item.id == data.before_id), -1)
                if position < 0:
                    raise InvalidDestination
            task.status = data.status
            target.insert(position, task)

        return BoardRead(tasks=self._mutate(reorder)[0])

    def sort(self, status: Status) -> BoardRead:
        def by_title(groups: dict[str, list[Task]]) -> None:
            groups[status].sort(key=lambda task: task.title.casefold())

        return BoardRead(tasks=self._mutate(by_title)[0])

    def delete(self, task_id: str) -> DeleteResult:
        def remove(groups: dict[str, list[Task]]) -> TaskRead:
            task = self._find(groups, task_id)
            groups[task.status].remove(task)
            task.deleted_at = datetime.now(UTC)
            return TaskRead.model_validate(task)

        tasks, deleted = self._mutate(remove)
        assert deleted is not None
        return DeleteResult(tasks=tasks, deleted=deleted)

    def restore(self, task_id: str) -> BoardRead:
        def insert(groups: dict[str, list[Task]]) -> None:
            task = self.session.get(Task, (self.owner_id, task_id))
            if task is None:
                raise TaskMissing
            if task.deleted_at is not None:
                task.deleted_at = None
                groups[task.status].insert(task.position, task)

        return BoardRead(tasks=self._mutate(insert)[0])

    def import_browser(self, tasks: list[TaskRead]) -> ImportResult:
        with self.session.begin():
            state = self._lock_board()
            groups = self._groups()
            if state.board_initialized or any(groups.values()):
                return ImportResult(tasks=self._tasks(groups), imported=False)

            seen: set[str] = set()
            for data in sorted(tasks, key=lambda task: task.position):
                if data.id in seen:
                    continue
                seen.add(data.id)
                task = Task(owner_id=self.owner_id, **data.model_dump())
                task.position = len(groups[task.status])
                self.session.add(task)
                groups[task.status].append(task)
            state.board_initialized = True
            return ImportResult(tasks=self._tasks(groups), imported=True)
