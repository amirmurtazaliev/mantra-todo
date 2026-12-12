from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    database_url: str = "postgresql+psycopg://todo:todo_dev_password@127.0.0.1:55439/todo"
    frontend_dir: Path = ROOT / "frontend" / "dist"
    session_cookie_secure: bool = False
    app_origin: str | None = None

    @property
    def secure_cookie(self) -> bool:
        return self.session_cookie_secure or (self.app_origin or "").lower().startswith("https://")


settings = Settings()
