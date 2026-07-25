from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    """Request model for chat messages sent to the AI backend."""

    message: str = Field(
        ...,
        min_length=1,
        max_length=2000,
        description="User message to be processed by the AI assistant (1-2000 characters).",
    )


class ChatResponse(BaseModel):
    """Response model returned by the AI backend for a chat request."""

    response: str = Field(..., description="AI-generated response to the user's message.")
