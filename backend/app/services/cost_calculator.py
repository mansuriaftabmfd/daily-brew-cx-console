"""Reusable cost calculation service for LLM evaluation benchmarks."""

from app.schemas.baseline import CostEstimate

COST_FORMULA_DESCRIPTION = (
    "(1000 / 1_000_000) * "
    "(avg_input_tokens * input_price_per_million_usd "
    "+ avg_output_tokens * output_price_per_million_usd) * usd_to_inr_rate"
)


class CostCalculator:
    """Computes configurable USD and INR cost per 1,000 questions."""

    @staticmethod
    def calculate_per_1000_questions(
        *,
        model_id: str,
        avg_input_tokens: float,
        avg_output_tokens: float,
        input_price_per_million_usd: float,
        output_price_per_million_usd: float,
        usd_to_inr_rate: float,
        pricing_as_of_date: str,
        exchange_rate_as_of_date: str,
    ) -> CostEstimate:
        """Compute estimated cost per 1,000 questions with separate I/O token prices."""
        if not model_id.strip():
            raise ValueError("model_id must be a non-empty string.")
        if avg_input_tokens < 0 or avg_output_tokens < 0:
            raise ValueError("Average token counts must be non-negative.")
        if input_price_per_million_usd < 0 or output_price_per_million_usd < 0:
            raise ValueError("Token prices must be non-negative.")
        if usd_to_inr_rate <= 0:
            raise ValueError("usd_to_inr_rate must be greater than zero.")
        if not pricing_as_of_date.strip():
            raise ValueError("pricing_as_of_date must be provided when pricing is set.")
        if not exchange_rate_as_of_date.strip():
            raise ValueError(
                "exchange_rate_as_of_date must be provided when exchange rate is set."
            )

        cost_per_1000_usd = (1000.0 / 1_000_000.0) * (
            avg_input_tokens * input_price_per_million_usd
            + avg_output_tokens * output_price_per_million_usd
        )
        cost_per_1000_inr = cost_per_1000_usd * usd_to_inr_rate

        return CostEstimate(
            model_id=model_id.strip(),
            avg_input_tokens=round(avg_input_tokens, 2),
            avg_output_tokens=round(avg_output_tokens, 2),
            input_price_per_million_usd=input_price_per_million_usd,
            output_price_per_million_usd=output_price_per_million_usd,
            usd_to_inr_rate=usd_to_inr_rate,
            pricing_as_of_date=pricing_as_of_date.strip(),
            exchange_rate_as_of_date=exchange_rate_as_of_date.strip(),
            estimated_cost_per_1000_usd=round(cost_per_1000_usd, 6),
            estimated_cost_per_1000_inr=round(cost_per_1000_inr, 4),
            formula=COST_FORMULA_DESCRIPTION,
        )
