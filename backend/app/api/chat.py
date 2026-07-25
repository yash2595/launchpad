from fastapi import APIRouter, Depends

from app.core.dependencies import get_ai_orchestrator
from app.orchestrator.ai_orchestrator import AIOrchestrator
from app.schemas.chat import ChatRequest, ChatResponse


router = APIRouter(prefix="/chat", tags=["Chat"])


@router.post("/", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    orchestrator: AIOrchestrator = Depends(get_ai_orchestrator),
) -> ChatResponse:
    """Receive a chat request, delegate processing to the orchestrator,
    and return the AI-generated response.
    """
    response = await orchestrator.process_message(request.message)
    return ChatResponse(response=response)