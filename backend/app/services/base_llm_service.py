from abc import ABC, abstractmethod
from typing import Protocol


class BaseLLMService(ABC):
    """Abstract base class defining the LLM service interface.

    Concrete implementations (e.g., QwenService, LlamaService, GPTService)
    should implement the `generate_response` method to produce a textual
    response for a given input message.
    """

    @abstractmethod
    async def generate_response(self, message: str) -> str:
        """Generate a text response for the provided message.

        Args:
            message: The user input message to generate a response for.

        Returns:
            A string containing the model-generated response.
        """
        raise NotImplementedError()
