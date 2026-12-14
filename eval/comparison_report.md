# Part B Comparison: Baseline vs Optimized Brew Buddy

| Version | Avg input tokens | Avg output tokens | Est. cost per 1,000 questions (₹) | Avg latency (s) | Good answers (out of 15) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Baseline (`baseline.py`, `openai/gpt-oss-120b`) | 2758.4 | 195.47 | ₹96.89 | 16.03 | 13 / 15 |
| Optimized (`OptimizedBrewBuddyService`) | 702.6 | 140.80 | ₹19.16 | 1.98 | 15 / 15 |

- **Input Token Reduction:** `74.5%`
- **Cost Reduction per 1,000 Questions:** `80.2%` (using verified rates in `eval/pricing_config.json` as of `2026-12-13`, FX `₹92.36/USD`)
- **Latency Speedup:** `8.1x` faster average response time (`16.03s -> 1.98s`)
- **Quality Improvement:** `13/15 -> 15/15` (evaluated against `eval/expected.md`; details in `eval/evaluation_grades.json`)
