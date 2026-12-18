"""Settings come only from environment variables (see .env.example). No secrets in code."""
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_ROOT / ".env", env_prefix="ASLI_", extra="ignore")

    env: Literal["development", "test", "production"] = "development"
    database_path: str = "data/asli.db"

    # Comma-separated exact origins. "*" is refused in production.
    cors_allow_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # SHA-256 hex of the admin key. Unset = admin routes are switched off (404).
    admin_api_key_sha256: str | None = None

    # Rate limits: requests per window (seconds), per client IP.
    rate_check_per_min: int = 10
    rate_image_per_min: int = 5
    rate_records_per_min: int = 20
    rate_admin_per_min: int = 5
    trust_proxy_headers: bool = False  # only behind ONE trusted reverse proxy

    max_text_chars: int = Field(default=4000, ge=100, le=20000)
    max_json_body_bytes: int = 32 * 1024
    max_image_bytes: int = 5 * 1024 * 1024
    max_image_pixels: int = 25_000_000

    retention_days: int = Field(default=30, ge=1, le=365)
    max_data_age_days: int = Field(default=14, ge=1)

    # Optional: reading screenshots with Claude. The model only EXTRACTS fields; rules decide.
    vision_enabled: bool = False
    extractor_model: str = "claude-opus-5-5"
    extractor_timeout_s: float = 30.0

    # Paths the admin reload uses. Never taken from a request.
    sebi_csv_path: str = "data/sample/sebi_register_SAMPLE.csv"
    sebi_is_sample: bool = True
    sebi_as_of: str = "2026-12-18"
    nse_csv_path: str = "data/sample/nse_equity_SAMPLE.csv"
    nse_is_sample: bool = True
    nse_as_of: str = "2026-12-18"

    log_level: str = "INFO"
    log_ip_salt: str = "change-me-in-env"

    @field_validator("database_path", "sebi_csv_path", "nse_csv_path")
    @classmethod
    def _resolve_rel(cls, v: str) -> str:
        if v == ":memory:" or v.startswith("file:"):
            return v
        p = Path(v)
        return str(p if p.is_absolute() else (BACKEND_ROOT / p).resolve())

    @field_validator("admin_api_key_sha256")
    @classmethod
    def _hex(cls, v: str | None) -> str | None:
        if v in (None, ""):
            return None
        v = v.strip().lower()
        if len(v) != 64 or any(c not in "0123456789abcdef" for c in v):
            raise ValueError("ASLI_ADMIN_API_KEY_SHA256 must be a 64-char SHA-256 hex digest")
        return v

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.cors_allow_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.env == "production"

    def validate_for_startup(self) -> None:
        if self.is_production:
            if "*" in self.origins:
                raise RuntimeError("CORS wildcard is not allowed in production")
            if self.log_ip_salt == "change-me-in-env":
                raise RuntimeError("Set ASLI_LOG_IP_SALT in production")


@lru_cache
def get_settings() -> Settings:
    return Settings()
