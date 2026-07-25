from fastapi import Depends

from app.services.qwen_service import QwenService
from app.orchestrator.ai_orchestrator import AIOrchestrator


def get_qwen_service() -> QwenService:
    """Create and return a new QwenService instance.

    This provider intentionally does not cache the instance so callers receive
    a fresh service object each time, keeping the function simple and testable.
    """
    return QwenService()


def get_ai_orchestrator(
    qwen_service: QwenService = Depends(get_qwen_service),
) -> AIOrchestrator:
    """Create and return an AIOrchestrator using the provided QwenService.

    The `qwen_service` parameter is injected by FastAPI using `Depends`.
    """
    return AIOrchestrator(qwen_service)
