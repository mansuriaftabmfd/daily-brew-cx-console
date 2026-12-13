# Part B Comparison: Baseline vs Optimized Brew Buddy

| Version | Avg input tokens | Avg output tokens | Avg latency (s) | Input token reduction |
| :--- | ---: | ---: | ---: | ---: |
| Baseline (Full KB) | 2758.4 | 195.47 | 16.03 | — |
| Optimized (Hybrid RAG + Routing + Skip-LLM) | 702.6 | 140.8 | 1.98 | 74.5% |