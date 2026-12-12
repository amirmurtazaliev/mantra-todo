from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints

STATUSES = ("not-started", "in-progress", "completed")
Status = Literal["not-started", "in-progress", "completed"]
Priority = Literal["", "low", "medium", "high"]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
TaskId = Annotated[str, StringConstraints(min_length=1, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$")]
Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]


class TaskInput(BaseModel):
    title: Title
    status: Status = "not-started"
    priority: Priority = ""
    tags: list[Tag] = Field(default_factory=list, max_length=12)


class TaskRead(TaskInput):
    model_config = ConfigDict(from_attributes=True)

    id: TaskId
    position: int = Field(ge=0)
    project: str = Field(default="charcoal", min_length=1, max_length=50)
    legacy_tag: str = Field(default="", max_length=50)
    created_at: AwareDatetime


class MoveTask(BaseModel):
    status: Status
    before_id: TaskId | None = None


class TaskImport(BaseModel):
    tasks: list[TaskRead] = Field(max_length=10000)


class BoardRead(BaseModel):
    tasks: list[TaskRead]


class CreateResult(BoardRead):
    created_id: TaskId


class DeleteResult(BoardRead):
    deleted: TaskRead


class ImportResult(BoardRead):
    imported: bool
