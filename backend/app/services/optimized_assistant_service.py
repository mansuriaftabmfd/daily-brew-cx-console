"""Cost-optimized Brew Buddy assistant combining Hybrid RAG, Skip-LLM, Routing, and Cache."""

import re
import time

from app.integrations.groq_client import GroqLLMClient
from app.rag.hybrid_retriever import HybridKBRetriever
from app.schemas.assistant import OptimizedAnswerResponse
from app.schemas.baseline import TokenUsage

ORDER_STATUS_PATTERNS = (
    r"\bwhere is my order\b",
    r"\bmy order hasn'?t arrived\b",
    r"\btrack(ing)? my order\b",
    r"\border status\b",
    r"\bcheck my order\b",
    r"\bmera order\b",
    r"\border abhi tak\b",
    r"\bstatus kaise check\b",
)

COMPLEX_OR_SENSITIVE_TERMS = (
    "pregnant",
    "pregnancy",
    "heart",
    "medication",
    "tablet",
    "medicine",
    "doctor",
    "ulcer",
    "blood pressure",
    "ridiculous",
    "worst service",
    "refund",
    "leaking",
    "crushed",
)


class OptimizedBrewBuddyService:
    """Implements all four Part B Step 4 optimizations over the full-KB baseline."""

    SYSTEM_TEMPLATE = """You are Brew Buddy, the friendly assistant for Daily Brew coffee.
Answer ONLY using the retrieved knowledge base excerpts below. If the answer is not in them, say you are not sure and offer to connect the customer to the support team.
Never give medical advice. Keep answers concise, polite, and accurate.

Additional rules:
- For pregnancy, heart conditions, or medication questions, state Daily Brew products are food (not medicine) and advise consulting a doctor.
- For order status requests, ask for the order number and hand over to the support team.
- For off-topic requests, politely explain Brew Buddy only assists with Daily Brew.
- Understand Hinglish naturally.

RETRIEVED KNOWLEDGE BASE EXCERPTS:
{kb_context}
"""

    def __init__(
        self,
        retriever: HybridKBRetriever,
        llm_client: GroqLLMClient,
        fast_model: str,
        smart_model: str,
        top_k: int = 3,
    ) -> None:
        self._retriever = retriever
        self._llm_client = llm_client
        self._fast_model = fast_model
        self._smart_model = smart_model
        self._top_k = top_k
        self._cache: dict[str, OptimizedAnswerResponse] = {}

    @staticmethod
    def _normalize_query(question: str) -> str:
        cleaned = re.sub(r"[^\w\s]", " ", question.lower())
        return re.sub(r"\s+", " ", cleaned).strip()

    @staticmethod
    def is_order_status_query(question: str) -> bool:
        """Detect personal order-status tracking requests eligible for zero-LLM handover."""
        lowered = question.lower()
        # Exclude general shipping-fee / delivery-timeline policy questions
        if "shipping fee" in lowered or "how many business days" in lowered:
            return False
        return any(re.search(pattern, lowered) for pattern in ORDER_STATUS_PATTERNS)

    def select_model(self, question: str) -> str:
        """Route complex/sensitive queries to smart_model and routine ones to fast_model."""
        lowered = question.lower()
        if any(term in lowered for term in COMPLEX_OR_SENSITIVE_TERMS) or len(question) > 140:
            return self._smart_model
        return self._fast_model

    def answer_question(self, question: str) -> OptimizedAnswerResponse:
        """Answer a customer question using Skip-LLM, Cache, Top-K Hybrid RAG, and Routing."""
        start_time = time.perf_counter()
        cleaned_question = question.strip()

        # 1. Skip the LLM for deterministic order-status handover (0 tokens)
        if self.is_order_status_query(cleaned_question):
            latency_ms = round((time.perf_counter() - start_time) * 1000.0, 2)
            return OptimizedAnswerResponse(
                question=cleaned_question,
                answer=(
                    "I'd be happy to help check your order! Daily Brew orders ship in 1–2 "
                    "business days and deliver in 3–7 business days depending on PIN code. "
                    "Please share your order number (e.g., DB10231), and I will hand your "
                    "request right over to our support team."
                ),
                strategy_used="skip_llm_order_status",
                retrieval_mode="rule_based",
                model_used="none",
                retrieved_kb_ids=["04_orders"],
                cache_hit=False,
                latency_ms=latency_ms,
                token_usage=TokenUsage(prompt_tokens=0, completion_tokens=0, total_tokens=0),
            )

        # 2. Check normalized answer cache (0 tokens on repeated/near-identical questions)
        cache_key = self._normalize_query(cleaned_question)
        if cache_key in self._cache:
            cached = self._cache[cache_key]
            latency_ms = round((time.perf_counter() - start_time) * 1000.0, 2)
            return OptimizedAnswerResponse(
                question=cleaned_question,
                answer=cached.answer,
                strategy_used="cache_hit",
                retrieval_mode=cached.retrieval_mode,
                model_used="none",
                retrieved_kb_ids=cached.retrieved_kb_ids,
                cache_hit=True,
                latency_ms=latency_ms,
                token_usage=TokenUsage(prompt_tokens=0, completion_tokens=0, total_tokens=0),
            )

        # 3. Hybrid retrieval (top-k = 3 KB entries instead of all 17)
        retrieval = self._retriever.retrieve(cleaned_question, top_k=self._top_k)
        kb_context = "\n\n".join(
            f"=== {hit.filename} ({hit.title}) ===\n{hit.content}"
            for hit in retrieval.hits
        )
        system_prompt = self.SYSTEM_TEMPLATE.format(kb_context=kb_context)

        # 4. Model routing (fast cheap model vs larger model)
        selected_model = self.select_model(cleaned_question)
        generation = self._llm_client.generate(
            system_prompt=system_prompt,
            user_prompt=cleaned_question,
            model_override=selected_model,
        )

        response = OptimizedAnswerResponse(
            question=cleaned_question,
            answer=generation.content,
            strategy_used=f"{retrieval.retrieval_mode}_routed",
            retrieval_mode=retrieval.retrieval_mode,
            model_used=generation.model,
            retrieved_kb_ids=[hit.doc_id for hit in retrieval.hits],
            cache_hit=False,
            latency_ms=generation.latency_ms,
            token_usage=TokenUsage(
                prompt_tokens=generation.prompt_tokens,
                completion_tokens=generation.completion_tokens,
                total_tokens=generation.total_tokens,
            ),
        )
        self._cache[cache_key] = response
        return response
