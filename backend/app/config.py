from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore", hide_input_in_errors=True)

    database_override: SecretStr | None = Field(default=None, validation_alias="DATABASE_URL")
    postgres_password: SecretStr | None = None
    postgres_host: str = "127.0.0.1"
    postgres_port: int = 55439
    frontend_dir: Path = ROOT / "frontend" / "dist"
    session_cookie_secure: bool = False
    app_origin: str | None = None

    @property
    def database_url(self) -> URL | str:
        if self.database_override:
            return self.database_override.get_secret_value()
        if not self.postgres_password:
            raise ValueError("Set POSTGRES_PASSWORD or DATABASE_URL in .env")
        return URL.create(
            "postgresql+psycopg", username="todo", password=self.postgres_password.get_secret_value(),
            host=self.postgres_host, port=self.postgres_port, database="todo",
        )

    @property
    def secure_cookie(self) -> bool:
        return self.session_cookie_secure or (self.app_origin or "").lower().startswith("https://")


settings = Settings()
