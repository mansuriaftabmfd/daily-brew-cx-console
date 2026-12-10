"""Full-KB baseline Q&A service for Phase 2 benchmarking."""

from app.integrations.groq_client import GroqLLMClient
from app.repositories.kb_repository import KnowledgeBaseRepository
from app.schemas.baseline import BaselineAnswerResponse, TokenUsage


class BaselineQAService:
    """Generates customer support answers by loading the entire KB into context."""

    SYSTEM_INSTRUCTIONS = """You are Daily Brew's Customer Experience (CX) support assistant.
Answer the customer's question using ONLY the Daily Brew Knowledge Base provided below.

Strict rules:
1. Grounding: Never invent policies, prices, store locations, financial figures, or product claims that are not in the Knowledge Base.
2. Unknown information: If the Knowledge Base does not contain the answer, clearly say you do not have that information and offer to escalate or contact support@dailybrew.in.
3. Medical / health safety: Never diagnose medical conditions, prescribe treatments, or advise on pregnancy, chronic illnesses, or medication interactions. State clearly that Daily Brew products are food/beverages (not medical treatments) and recommend consulting a qualified doctor or healthcare professional.
4. Off-topic requests: If the question is unrelated to Daily Brew (e.g., coding, sports, general trivia, stock advice), politely explain that you can only help with Daily Brew products, orders, and support policies.
5. Angry customers: Stay calm, empathetic, apologize sincerely for the inconvenience, and provide clear, actionable next steps based on policy.
6. Hinglish / multilingual queries: Understand Hinglish naturally and reply clearly, politely, and accurately based on the Knowledge Base.

=== DAILY BREW KNOWLEDGE BASE ===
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
        """Format the system prompt with the full knowledge-base text."""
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
