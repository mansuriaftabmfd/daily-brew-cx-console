"""API endpoint exposing the Phase 2 full-KB baseline Q&A service."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.integrations.groq_client import (
    GroqConfigurationError,
    GroqLLMClient,
    GroqServiceError,
)
from app.repositories.kb_repository import KnowledgeBaseRepository
from app.schemas.baseline import BaselineAnswerRequest, BaselineAnswerResponse
from app.services.baseline_service import BaselineQAService

router = APIRouter(prefix="/baseline", tags=["baseline"])


def get_baseline_service(
    settings: Annotated[Settings, Depends(get_settings)],
) -> BaselineQAService:
    """Construct a BaselineQAService instance from application settings."""
    kb_repo = KnowledgeBaseRepository(kb_dir=settings.kb_dir)
    llm_client = GroqLLMClient(
        api_key=settings.groq_api_key,
        model=settings.groq_model,
        temperature=settings.groq_temperature,
        max_tokens=settings.groq_max_tokens,
        timeout_seconds=settings.groq_timeout_seconds,
    )
    return BaselineQAService(kb_repository=kb_repo, llm_client=llm_client)


@router.post(
    "/ask",
    response_model=BaselineAnswerResponse,
    summary="Ask the full-KB Groq baseline assistant",
    description="Sends the full Daily Brew knowledge base and user question to Groq.",
)
def ask_baseline(
    payload: BaselineAnswerRequest,
    service: Annotated[BaselineQAService, Depends(get_baseline_service)],
) -> BaselineAnswerResponse:
    """Answer a customer question using the Phase 2 full-KB baseline."""
    try:
        return service.answer_question(payload.question)
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc
    except GroqConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except GroqServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
