from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from .auth import Authenticated
from .db import get_session
from .schemas import BoardRead, CreateResult, DeleteResult, ImportResult, MoveTask, Status, TaskId, TaskImport, TaskInput
from .service import TaskBoard

router = APIRouter(prefix="/api")
Database = Annotated[Session, Depends(get_session)]


@router.get("/health")
def health(session: Database) -> dict[str, str]:
    session.execute(text("SELECT 1"))
    return {"status": "ok"}


@router.get("/tasks")
def list_tasks(session: Database, account: Authenticated) -> BoardRead:
    return TaskBoard(session, account.id).read()


@router.post("/tasks", status_code=201)
def create_task(data: TaskInput, session: Database, account: Authenticated) -> CreateResult:
    return TaskBoard(session, account.id).create(data)


@router.post("/tasks/{task_id}/restore")
def restore_task(task_id: TaskId, session: Database, account: Authenticated) -> BoardRead:
    return TaskBoard(session, account.id).restore(task_id)


@router.put("/tasks/{task_id}")
def update_task(task_id: TaskId, data: TaskInput, session: Database, account: Authenticated) -> BoardRead:
    return TaskBoard(session, account.id).update(task_id, data)


@router.post("/tasks/{task_id}/move")
def move_task(task_id: TaskId, data: MoveTask, session: Database, account: Authenticated) -> BoardRead:
    return TaskBoard(session, account.id).move(task_id, data)


@router.delete("/tasks/{task_id}")
def delete_task(task_id: TaskId, session: Database, account: Authenticated) -> DeleteResult:
    return TaskBoard(session, account.id).delete(task_id)


@router.post("/columns/{status}/sort")
def sort_column(status: Status, session: Database, account: Authenticated) -> BoardRead:
    return TaskBoard(session, account.id).sort(status)


@router.post("/import")
def import_browser(data: TaskImport, session: Database, account: Authenticated) -> ImportResult:
    return TaskBoard(session, account.id).import_browser(data.tasks)
