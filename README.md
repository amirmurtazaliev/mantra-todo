# Mantra To-do

Персональная канбан-доска для повседневных задач. Создайте карточку, добавьте теги и приоритет, а затем перемещайте её между колонками **Not Started**, **In Progress** и **Completed**. Порядок карточек сохраняется в PostgreSQL и доступен после входа с другого устройства.

Интерфейс на английском языке. У каждого аккаунта своя доска.

- Перетаскивайте карточки мышью или меняйте колонку через **Move to** в редакторе.
- Сортируйте задачи по названию и отслеживайте прогресс по доске.
- Отменяйте случайное удаление и переносите задачи из старой версии приложения.

## Быстрый запуск

Нужны Docker и Docker Compose. Выполните в корне проекта команду

```sh
docker compose up --build -d --wait
```

Откройте [регистрацию](http://127.0.0.1:8765/register), затем [доску](http://127.0.0.1:8765/board). Доступны [документация API](http://127.0.0.1:8765/docs) и [проверка подключения к БД](http://127.0.0.1:8765/api/health).

При запуске контейнер применяет миграции Alembic. Команда `docker compose down` остановит приложение и сохранит данные в томе PostgreSQL. Порты привязаны к localhost. Перед публикацией сервиса прочитайте [отчёт о безопасности](SECURITY.md).

## Как устроен проект

| Каталог | Назначение |
| --- | --- |
| [frontend/src](frontend/src) | React 19, TypeScript и Vite. Страницы, редактор карточек и клиент API |
| [backend/app](backend/app) | FastAPI, Pydantic и SQLAlchemy. Сессии, проверка данных и операции с доской |
| [backend/migrations](backend/migrations) | История схемы PostgreSQL 17 |
| [backend/tests](backend/tests) | Интеграционные тесты API на временных схемах PostgreSQL |

Сервер определяет владельца доски по сессии. При изменении карточек он блокирует строку аккаунта на время транзакции и пересчитывает позиции. Изменения разных пользователей могут выполняться параллельно.

## Разработка в PowerShell

Используйте Python 3.12+ и Node.js 22. Команды рассчитаны на запуск из корня проекта с настройками по умолчанию.

```powershell
docker compose up -d --wait db
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e "./backend[test]"
.\.venv\Scripts\python.exe -m alembic -c backend/alembic.ini upgrade head
npm.cmd --prefix frontend ci
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Во втором терминале выполните `npm.cmd --prefix frontend run dev` и откройте [Vite](http://127.0.0.1:5173/). Запросы к `/api` проксируются на порт 8000. Другой адрес API задаётся через `MANTRA_API_TARGET`.

При необходимости скопируйте [.env.example](.env.example) в `.env`. Для локального Python настройте `DATABASE_URL`. Compose собирает строку подключения внутри сети контейнеров из `POSTGRES_PASSWORD`.

## Проверки

Для тестов нужна отдельная база разработки с правом создавать схемы. Ниже используется локальный контейнер с демонстрационными настройками. Без переменной `TODO_TEST_DATABASE_URL` интеграционные тесты пропускаются.

```powershell
$env:TODO_TEST_DATABASE_URL = "postgresql+psycopg://todo:todo_dev_password@127.0.0.1:55439/todo"
.\.venv\Scripts\python.exe -m pytest -q backend/tests
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend audit
```

## Перенос старых задач

Для импорта из браузера откройте прежний адрес в том же профиле браузера. На новой доске выберите **Import tasks from this browser**. Исходные данные останутся в браузере. Колонки Backlog и To-do станут Not Started, Review перейдёт в In Progress, а Completed сохранится.

Архив прежней общей доски PostgreSQL можно целиком передать одному существующему аккаунту. Перед переносом сделайте резервную копию и проверьте владельца аккаунта. Команда удаляет перенесённые записи из архива в той же транзакции. Замените адрес в примере на адрес получателя.

```sh
docker compose exec app python -m app.claim_legacy owner@example.com
```
