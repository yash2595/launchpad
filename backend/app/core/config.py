"""Application configuration using pydantic BaseSettings.

This module exposes a single `settings` instance that loads values from
environment variables and a local `.env` file. It is written to be
compatible with pydantic v1 and v2 settings configuration.
"""
from typing import Optional, Dict, Any

import pydantic
from pydantic import BaseSettings


def _is_pydantic_v2() -> bool:
    try:
        ver = tuple(int(x) for x in pydantic.__version__.split(".")[:1])
        return ver[0] >= 2
    except Exception:
        return False


if _is_pydantic_v2():
    # pydantic v2 style
    class Settings(BaseSettings):
        """Application settings loaded from environment or .env file."""

        QWEN_API_KEY: Optional[str]
        QWEN_BASE_URL: Optional[str]
        QWEN_MODEL: Optional[str]

        model_config: Dict[str, Any] = {
            "env_file": ".env",
            "extra": "ignore",
        }


else:
    # pydantic v1 style
    class Settings(BaseSettings):
        """Application settings loaded from environment or .env file."""

        QWEN_API_KEY: Optional[str]
        QWEN_BASE_URL: Optional[str]
        QWEN_MODEL: Optional[str]

        class Config:  # type: ignore
            env_file = ".env"
            extra = "ignore"


# Singleton settings instance used throughout the application.
settings = Settings()
