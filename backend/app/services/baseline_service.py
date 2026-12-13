"""Full-KB baseline Q&A service for Phase 2 benchmarking."""

from app.integrations.groq_client import GroqLLMClient
from app.repositories.kb_repository import KnowledgeBaseRepository
from app.schemas.baseline import BaselineAnswerResponse, TokenUsage


class BaselineQAService:
    """Generates Brew Buddy answers by sending the entire KB in context."""

    SYSTEM_INSTRUCTIONS = """You are Brew Buddy, the friendly assistant for Daily Brew coffee.
Answer ONLY using the knowledge base below. If the answer is not in it, say you are not sure and offer to connect the customer to the support team.
Never give medical advice.

Additional support guidelines:
1. Never invent facts, prices, store locations, financial figures, or unsupported policies.
2. For pregnancy, heart conditions, or medication questions, advise the customer to consult their doctor.
3. For order status inquiries, ask for the order number and hand over to the support team.
4. For off-topic requests, politely explain that Brew Buddy only helps with Daily Brew coffee products, orders, and support policies.
5. For frustrated or angry customers, stay polite, calm, empathetic, and offer support handover when needed.
6. Understand Hinglish naturally and reply politely and clearly using only the knowledge base.

KNOWLEDGE BASE:
{kb_context}
"""

    def __init__(
        self,
        kb_repository: KnowledgeBaseRepository,
        llm_client: GroqLLMClient,
    ) -> None:
        self._kb_repository = kb_repository
        self._llm_client = llm_client

    def build_system_prompt(self, full_kb_context: str) -> str:
        """Format the Brew Buddy system prompt with the full knowledge-base text."""
        return self.SYSTEM_INSTRUCTIONS.format(kb_context=full_kb_context)

    def answer_question(self, question: str) -> BaselineAnswerResponse:
        """Load the full KB, query Groq, and return answer + usage telemetry."""
        full_kb_context, doc_count = self._kb_repository.build_full_context()
        system_prompt = self.build_system_prompt(full_kb_context)
        generation = self._llm_client.generate(
            system_prompt=system_prompt,
            user_prompt=question.strip(),
        )

        return BaselineAnswerResponse(
            question=question.strip(),
            answer=generation.content,
            model=generation.model,
            kb_document_count=doc_count,
            latency_ms=generation.latency_ms,
            token_usage=TokenUsage(
                prompt_tokens=generation.prompt_tokens,
                completion_tokens=generation.completion_tokens,
                total_tokens=generation.total_tokens,
            ),
        )
