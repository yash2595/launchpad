"""Orchestrator layer for AI workflows.

The AIOrchestrator coordinates calls to AI services (e.g. QwenService).
It is intentionally lightweight and focuses on delegation. This keeps the
orchestrator testable and allows future extension (RAG, tool-calling, etc.).
"""
from typing import Any

from ..services.qwen_service import QwenService


class AIOrchestrator:
    """Orchestrator that delegates message processing to an AI service.

    The orchestrator receives dependencies via constructor injection so that
    it remains decoupled from concrete implementations and is easy to test.
    """

    def __init__(self, qwen_service: QwenService) -> None:
        """Initialize the orchestrator with a QwenService instance.

        Args:
            qwen_service: An instance responsible for communicating with Qwen.
        """
        self._qwen_service = qwen_service

    async def process_message(self, message: str) -> str:
        """Process a user message and return the AI-generated response.

        This method currently delegates directly to the injected
        `QwenService.generate_response` method. Future responsibilities may
        include routing, tool invocation, RAG, memory management, and more.

        Args:
            message: The user-provided message to process.

        Returns:
            The response string from the AI service.
        """
        response: str = await self._qwen_service.generate_response(message)
        return response
