from typing import Any, Dict, Optional

from app.core.config import settings
from app.core.http_client import HttpClient
from app.services.base_llm_service import BaseLLMService


class QwenService(BaseLLMService):
    """Service responsible for communicating with the Qwen model.

    The service reads configuration from the application settings and
    delegates HTTP work to an injected `HttpClient` instance. Network calls
    are not performed in this placeholder implementation.
    """

    def __init__(self, http_client: HttpClient) -> None:
        """Initialize the QwenService with required dependencies and config.

        Args:
            http_client: An HTTP client used to perform requests.

        Raises:
            ValueError: If the QWEN API key is not configured.
        """
        self._http_client = http_client

        # Load configuration from the central settings singleton
        self.api_key: Optional[str] = settings.QWEN_API_KEY
        self.base_url: Optional[str] = settings.QWEN_BASE_URL
        self.model: Optional[str] = settings.QWEN_MODEL

        if not self.api_key:
            raise ValueError("Missing QWEN_API_KEY in application settings")

    async def generate_response(self, message: str) -> str:
        """Prepare a request payload for the Qwen Chat Completion API.

        This method prepares the headers and JSON body that would be sent to
        the Qwen API but does not perform any network I/O in this placeholder
        implementation. It returns a static placeholder response for now.

        Args:
            message: The user input message.

        Returns:
            A placeholder response string.
        """
        # Prepare headers and payload for future request (do not send)
        headers: Dict[str, str] = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

        payload: Dict[str, Any] = {
            "model": self.model or "qwen",
            # Qwen chat completion payload commonly accepts a messages list;
            # keeping a minimal, extensible shape here.
            "messages": [
                {"role": "user", "content": {"text": message}}
            ],
            "max_tokens": 512,
        }

        # Placeholder: in future we will call:
        # await self._http_client.post(f"{self.base_url}/v1/chat/completions", json=payload, headers=headers)

        return "Qwen Service Initialized Successfully"