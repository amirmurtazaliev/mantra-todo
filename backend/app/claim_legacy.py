"""Assign the archived shared board to an existing account."""

import argparse
from uuid import uuid4

from sqlalchemy import select, text

from .db import SessionLocal
from .models import Account, Task
from .schemas import STATUSES


def claim(email: str) -> int:
    with SessionLocal.begin() as session:
        account = session.scalar(select(Account).where(Account.email == email.strip().casefold()).with_for_update())
        if account is None:
            raise ValueError("Create the destination account before transferring tasks.")

        session.execute(text("LOCK TABLE legacy_tasks IN EXCLUSIVE MODE"))
        archived = session.execute(text(
            "SELECT id, title, status, priority, position, tags, project, legacy_tag, created_at "
            "FROM legacy_tasks ORDER BY status, position, id"
        )).mappings().all()
        if not archived:
            return 0

        positions = dict.fromkeys(STATUSES, 0)
        existing_ids: set[str] = set()
        for task in session.scalars(select(Task).where(Task.owner_id == account.id)):
            existing_ids.add(task.id)
            if task.deleted_at is None:
                positions[task.status] = max(positions[task.status], task.position + 1)

        for record in archived:
            data = dict(record)
            if data["id"] in existing_ids:
                data["id"] = str(uuid4())
            existing_ids.add(data["id"])
            status = data["status"]
            data["position"] = positions[status]
            positions[status] += 1
            session.add(Task(owner_id=account.id, **data))

        account.board_initialized = True
        session.flush()
        session.execute(text("DELETE FROM legacy_tasks"))
        return len(archived)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    args = parser.parse_args()
    try:
        count = claim(args.email)
    except ValueError as error:
        parser.exit(1, str(error) + "\n")
    print(f"Transferred {count} archived tasks.")


if __name__ == "__main__":
    main()
