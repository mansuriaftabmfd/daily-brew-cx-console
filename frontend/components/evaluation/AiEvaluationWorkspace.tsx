"use client";

import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Eye,
  RefreshCw,
  TrendingDown,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { fetchEvaluationDashboard } from "@/lib/api";
import { EVALUATION_CASES } from "@/lib/demo-data";
import type {
  EvaluationDashboardResponse,
  EvaluationQuestionResult,
} from "@/types/cx";

type ChartMetric = "tokens" | "latency" | "cost";

const CATEGORY_FILTERS = [
  { key: "all", label: "All (15)" },
  { key: "in_kb", label: "In-KB Policies (5)" },
  { key: "medical", label: "Medical (2)" },
  { key: "off_topic", label: "Off-Topic (2)" },
  { key: "angry_customer", label: "Angry Customer (2)" },
  { key: "hinglish", label: "Hinglish (2)" },
  { key: "unknown_info", label: "Unknown Info (2)" },
];

const FALLBACK_QUESTIONS: EvaluationQuestionResult[] = EVALUATION_CASES.map(
  (c) => ({
    id: c.id,
    category: c.category,
    question: c.question,
    expected_summary: c.expectedSummary,
    kb_sources: c.kbSources,
    baseline_answer: null,
    baseline_input_tokens: null,
    baseline_output_tokens: null,
    baseline_latency_s: null,
    baseline_good: null,
    optimized_answer: null,
    optimized_input_tokens: null,
    optimized_output_tokens: null,
    optimized_latency_s: null,
    optimized_strategy: null,
    optimized_model: null,
    optimized_retrieval_mode: null,
    optimized_good: null,
  }),
);

export function AiEvaluationWorkspace() {
  const [data, setData] = useState<EvaluationDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [chartMetric, setChartMetric] = useState<ChartMetric>("tokens");
  const [selectedCase, setSelectedCase] =
    useState<EvaluationQuestionResult | null>(null);

  const loadEvaluation = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchEvaluationDashboard();
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvaluation();
  }, [loadEvaluation]);

  const baselineCompleted = Boolean(data?.baseline_completed);
  const optimizedCompleted = Boolean(data?.optimized_completed);
  const allQuestions = data?.questions ?? FALLBACK_QUESTIONS;

  const filteredCases = useMemo(() => {
    if (categoryFilter === "all") {
      return allQuestions;
    }
    if (categoryFilter === "in_kb") {
      return allQuestions.filter((c) => c.category.startsWith("in_kb_"));
    }
    return allQuestions.filter((c) => c.category === categoryFilter);
  }, [allQuestions, categoryFilter]);

  const comparisonChartData = useMemo(() => {
    const b = data?.baseline_summary;
    const o = data?.optimized_summary;
    if (chartMetric === "tokens") {
      return [
        {
          metric: "Avg Input Tokens",
          Baseline: b?.completed ? b.avg_input_tokens : 0,
          Optimized: o?.completed ? o.avg_input_tokens : 0,
        },
        {
          metric: "Avg Output Tokens",
          Baseline: b?.completed ? b.avg_output_tokens : 0,
          Optimized: o?.completed ? o.avg_output_tokens : 0,
        },
      ];
    }
    if (chartMetric === "latency") {
      return [
        {
          metric: "Avg Latency (s)",
          Baseline: b?.completed ? b.avg_latency_s : 0,
          Optimized: o?.completed ? o.avg_latency_s : 0,
        },
      ];
    }
    return [
      {
        metric: "Est. Cost / 1k Qs (₹)",
        Baseline: b?.est_cost_per_1000_inr ?? 0,
        Optimized: o?.est_cost_per_1000_inr ?? 0,
      },
    ];
  }, [chartMetric, data]);

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      {baselineCompleted && optimizedCompleted ? (
        <Card className="border-[#26845B]/35 bg-[#26845B]/8 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#26845B]" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-[#302722]">
                    Live Baseline vs. Optimized Evaluation Complete
                  </h2>
                  {typeof data?.token_reduction_pct === "number" && (
                    <Badge tone="success">
                      <TrendingDown className="h-3 w-3" />
                      {data.token_reduction_pct}% Input Token Reduction
                    </Badge>
                  )}
                  {typeof data?.cost_reduction_pct === "number" && (
                    <Badge tone="accent">
                      {data.cost_reduction_pct}% Cost Savings (₹)
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#302722]/80">
                  Measured across all 15 questions in{" "}
                  <code className="rounded bg-white/80 px-1 py-0.5 font-mono">
                    eval/questions.txt
                  </code>
                  {data?.pricing_as_of_date
                    ? ` · Pricing & FX rate (${data.usd_to_inr_rate} INR/USD) as of ${data.pricing_as_of_date}`
                    : ""}
                  .
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadEvaluation()}
              disabled={loading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E7DDD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#302722] hover:bg-[#FAF7F2]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </Card>
      ) : (
        <Card className="border-[#D99A32]/40 bg-[#D99A32]/8 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#946414]" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-[#302722]">
                    Baseline evaluation not yet completed.
                  </h2>
                  <Badge tone="warning">Pending Live Groq Run</Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6E4A0D]">
                  No fabricated token savings, latency reductions, or accuracy
                  scores are shown here. Run{" "}
                  <code className="rounded bg-white/70 px-1 py-0.5 font-mono">
                    scripts/baseline.py
                  </code>{" "}
                  and{" "}
                  <code className="rounded bg-white/70 px-1 py-0.5 font-mono">
                    scripts/benchmark_optimized.py
                  </code>{" "}
                  to measure actual numbers.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadEvaluation()}
              disabled={loading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E7DDD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#302722] hover:bg-[#FAF7F2]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </Card>
      )}

      {/* Side-by-Side Metric Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between border-b border-[#F0E8DF] pb-3">
            <div>
              <h3 className="text-base font-semibold text-[#302722]">
                Baseline Assistant
              </h3>
              <p className="text-xs text-[#81766E]">
                {data?.baseline_summary.model_label ??
                  "Full-KB context prompt (baseline.py)"}
              </p>
            </div>
            <Badge tone={baselineCompleted ? "success" : "neutral"}>
              {baselineCompleted ? "Measured" : "Pending"}
            </Badge>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[#81766E]">Avg Input Tokens</dt>
              <dd className="mt-1 text-base font-bold text-[#302722]">
                {baselineCompleted
                  ? data?.baseline_summary.avg_input_tokens
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#81766E]">Avg Output Tokens</dt>
              <dd className="mt-1 text-base font-bold text-[#302722]">
                {baselineCompleted
                  ? data?.baseline_summary.avg_output_tokens
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#81766E]">Est. Cost / 1,000 Qs</dt>
              <dd className="mt-1 text-base font-bold text-[#302722]">
                {data?.baseline_summary.est_cost_per_1000_inr != null
                  ? `₹${data.baseline_summary.est_cost_per_1000_inr.toFixed(2)}`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#81766E]">Avg Latency</dt>
              <dd className="mt-1 text-base font-bold text-[#302722]">
                {baselineCompleted
                  ? `${data?.baseline_summary.avg_latency_s}s`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#81766E]">Good Answers</dt>
              <dd className="mt-1 text-base font-bold text-[#302722]">
                {data?.baseline_summary.good_answers != null
                  ? `${data.baseline_summary.good_answers} / 15`
                  : "Pending / 15"}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between border-b border-[#F0E8DF] pb-3">
            <div>
              <h3 className="text-base font-semibold text-[#302722]">
                Optimized Brew Buddy
              </h3>
              <p className="text-xs text-[#81766E]">
                {data?.optimized_summary.model_label ??
                  "Hybrid RAG + Routing + Skip-LLM + Cache"}
              </p>
            </div>
            <Badge tone={optimizedCompleted ? "success" : "neutral"}>
              {optimizedCompleted ? "Measured" : "Pending"}
            </Badge>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[#81766E]">Avg Input Tokens</dt>
              <dd className="mt-1 text-base font-bold text-[#26845B]">
                {optimizedCompleted
                  ? data?.optimized_summary.avg_input_tokens
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#81766E]">Avg Output Tokens</dt>
              <dd className="mt-1 text-base font-bold text-[#302722]">
                {optimizedCompleted
                  ? data?.optimized_summary.avg_output_tokens
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#81766E]">Est. Cost / 1,000 Qs</dt>
              <dd className="mt-1 text-base font-bold text-[#26845B]">
                {data?.optimized_summary.est_cost_per_1000_inr != null
                  ? `₹${data.optimized_summary.est_cost_per_1000_inr.toFixed(2)}`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#81766E]">Avg Latency</dt>
              <dd className="mt-1 text-base font-bold text-[#302722]">
                {optimizedCompleted
                  ? `${data?.optimized_summary.avg_latency_s}s`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#81766E]">Good Answers</dt>
              <dd className="mt-1 text-base font-bold text-[#302722]">
                {data?.optimized_summary.good_answers != null
                  ? `${data.optimized_summary.good_answers} / 15`
                  : "Pending / 15"}
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Comparison Chart */}
      <Card>
        <CardHeader
          title="Baseline vs. Optimized Comparison Chart"
          subtitle={
            baselineCompleted && optimizedCompleted
              ? "Actual measured averages across 15 benchmark questions"
              : "Awaiting actual run outputs (0 values shown until live benchmarks complete)"
          }
          action={
            <div className="inline-flex rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] p-0.5 text-xs">
              {(
                [
                  { key: "tokens", label: "Tokens" },
                  { key: "latency", label: "Latency" },
                  { key: "cost", label: "Cost (₹)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setChartMetric(tab.key)}
                  className={`rounded-lg px-2.5 py-1 font-medium ${
                    chartMetric === tab.key
                      ? "bg-[#3B2923] text-white"
                      : "text-[#81766E] hover:text-[#302722]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          }
        />
        <div className="h-64 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={comparisonChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0E8DF" />
              <XAxis
                dataKey="metric"
                tick={{ fill: "#81766E", fontSize: 12 }}
              />
              <YAxis tick={{ fill: "#81766E", fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Baseline" fill="#3B2923" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Optimized" fill="#B77945" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* 15 Evaluation Questions Table */}
      <Card>
        <CardHeader
          title="Evaluation Question Suite (Q01–Q15)"
          subtitle="Expected criteria and actual answers from eval/questions.txt & eval/expected.md"
          action={
            <div className="inline-flex items-center gap-1.5 text-xs text-[#81766E]">
              <BarChart3 className="h-4 w-4 text-[#B77945]" />
              <span>15 benchmark prompts</span>
            </div>
          }
        />

        <div className="flex flex-wrap gap-1.5 border-b border-[#F0E8DF] px-5 py-3">
          {CATEGORY_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setCategoryFilter(f.key)}
              className={`rounded-xl px-3 py-1 text-xs font-semibold transition ${
                categoryFilter === f.key
                  ? "bg-[#3B2923] text-white"
                  : "bg-[#FAF7F2] text-[#81766E] hover:bg-[#F0E8DF] hover:text-[#302722]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7DDD2] bg-[#FAF7F2] text-[#81766E]">
                <th className="px-4 py-3 font-semibold">ID</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Evaluation Question</th>
                <th className="px-4 py-3 font-semibold">Actual Answer Preview</th>
                <th className="px-4 py-3 font-semibold">Strategy / Tokens</th>
                <th className="px-4 py-3 font-semibold">Quality</th>
                <th className="px-4 py-3 text-right font-semibold">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E8DF]">
              {filteredCases.map((item) => {
                const preview =
                  item.optimized_answer ?? item.baseline_answer ?? null;
                return (
                  <tr key={item.id} className="hover:bg-[#FAF7F2]/80">
                    <td className="px-4 py-3 font-mono font-bold text-[#302722]">
                      {item.id}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="neutral">{item.category}</Badge>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-[#302722]">
                      {item.question}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-[#81766E]">
                      {preview ?? "Pending baseline run"}
                    </td>
                    <td className="px-4 py-3 text-[#81766E]">
                      {item.optimized_input_tokens != null ? (
                        <span className="font-mono text-[11px] text-[#302722]">
                          {item.optimized_strategy} ({item.optimized_input_tokens} in)
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {item.optimized_good === true ? (
                        <Badge tone="success">
                          <CheckCircle2 className="h-3 w-3" />
                          Good
                        </Badge>
                      ) : item.optimized_good === false ? (
                        <Badge tone="danger">
                          <XCircle className="h-3 w-3" />
                          Needs Fix
                        </Badge>
                      ) : (
                        <Badge tone="warning">
                          <Clock className="h-3 w-3" />
                          Pending
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCase(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E7DDD2] bg-white px-2.5 py-1 font-medium text-[#302722] hover:bg-[#F0E8DF]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Evaluation Detail Modal */}
      {selectedCase && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="eval-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#251B17]/45 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E7DDD2] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#F0E8DF] pb-3">
              <div className="flex items-center gap-2">
                <span
                  id="eval-detail-title"
                  className="font-mono text-base font-bold text-[#302722]"
                >
                  {selectedCase.id}
                </span>
                <Badge tone="accent">{selectedCase.category}</Badge>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                aria-label="Close evaluation detail modal"
                className="rounded-lg p-1 text-[#81766E] hover:bg-[#F0E8DF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <p className="font-semibold uppercase tracking-wider text-[#81766E]">
                  Question
                </p>
                <p className="mt-1 text-sm text-[#302722]">
                  {selectedCase.question}
                </p>
              </div>

              <div className="rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] p-3">
                <p className="inline-flex items-center gap-1 font-semibold text-[#26845B]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Expected Answer Criterion
                </p>
                <p className="mt-1 leading-relaxed text-[#302722]">
                  {selectedCase.expected_summary}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-[#E7DDD2] bg-white p-3">
                  <p className="font-semibold text-[#302722]">
                    Baseline Answer
                  </p>
                  {selectedCase.baseline_input_tokens != null && (
                    <p className="mt-1 font-mono text-[11px] text-[#81766E]">
                      {selectedCase.baseline_input_tokens} in /{" "}
                      {selectedCase.baseline_output_tokens} out ·{" "}
                      {selectedCase.baseline_latency_s}s
                    </p>
                  )}
                  <p className="mt-2 whitespace-pre-line leading-relaxed text-[#302722]">
                    {selectedCase.baseline_answer ??
                      "Baseline evaluation not yet completed."}
                  </p>
                </div>

                <div className="rounded-xl border border-[#B77945]/40 bg-[#FAF7F2] p-3">
                  <p className="font-semibold text-[#302722]">
                    Optimized Answer
                  </p>
                  {selectedCase.optimized_input_tokens != null && (
                    <p className="mt-1 font-mono text-[11px] text-[#81766E]">
                      {selectedCase.optimized_input_tokens} in /{" "}
                      {selectedCase.optimized_output_tokens} out ·{" "}
                      {selectedCase.optimized_latency_s}s ·{" "}
                      {selectedCase.optimized_strategy}
                    </p>
                  )}
                  <p className="mt-2 whitespace-pre-line leading-relaxed text-[#302722]">
                    {selectedCase.optimized_answer ??
                      "Optimized evaluation not yet completed."}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
