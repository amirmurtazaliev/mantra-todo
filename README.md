# Mantra To-do

Персональная канбан-доска для повседневных задач. Создайте карточку, добавьте теги и приоритет, а затем перемещайте её между колонками **Not Started**, **In Progress** и **Completed**. Порядок карточек сохраняется в PostgreSQL и доступен после входа с другого устройства.

Интерфейс на английском языке. У каждого аккаунта своя доска.

- Перетаскивайте карточки мышью или меняйте колонку через **Move to** в редакторе.
- Сортируйте задачи по названию и отслеживайте прогресс по доске.
- Отменяйте случайное удаление и переносите задачи из старой версии приложения.

## Быстрый запуск

Нужны Docker и Docker Compose. При первом запуске из корня проекта создайте локальный `.env` со случайным паролем. Команда работает в PowerShell и Bash и откажется перезаписывать существующий файл.

```sh
docker run --rm -v "${PWD}:/work" -w /work python:3.13-slim python -c "import secrets; print('POSTGRES_PASSWORD=' + secrets.token_hex(32), file=open('.env', 'x'))"
```

Если том PostgreSQL уже существует, используйте текущий пароль роли `todo` в `.env`. Для смены пароля сначала измените его в самой базе. Замена файла не меняет пароль в существующем томе.

Запустите сервисы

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

Используйте Python 3.12+ и Node.js 22. Команды рассчитаны на запуск из корня проекта с файлом `.env` из предыдущего раздела.

```powershell
docker compose up -d --wait db
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e "./backend[test]"
.\.venv\Scripts\python.exe -m alembic -c backend/alembic.ini upgrade head
npm.cmd --prefix frontend ci
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Во втором терминале выполните `npm.cmd --prefix frontend run dev` и откройте [Vite](http://127.0.0.1:5173/). Запросы к `/api` проксируются на порт 8000. Другой адрес API задаётся через `MANTRA_API_TARGET`.

Параметры описаны в [.env.example](.env.example). Для отдельной базы локальный Python принимает `DATABASE_URL`. В Compose оба сервиса используют `POSTGRES_PASSWORD`. Не публикуйте `.env` и вывод `docker compose config` с подставленными значениями.

## Проверки

Для тестов нужна отдельная база разработки с правом создавать схемы. Значение `local` использует пароль из `.env` для локального контейнера. Для отдельной тестовой базы передайте её URL через менеджер секретов. Без переменной `TODO_TEST_DATABASE_URL` интеграционные тесты пропускаются.

```powershell
$env:TODO_TEST_DATABASE_URL = "local"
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
