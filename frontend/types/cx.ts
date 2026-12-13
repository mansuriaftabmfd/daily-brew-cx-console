import type { TokenUsage } from "@/types/health";

export interface OrderRecord {
  order_id: string;
  customer_phone: string;
  customer_name: string;
  created_at: string;
  status: string;
  courier: string;
  awb: string;
  pincode: string;
  items: string;
  total: number;
  is_delayed_shipment: boolean;
}

export interface OrderSearchResponse {
  query: string;
  matched_customer_phones: string[];
  total_orders: number;
  orders: OrderRecord[];
}

export interface TicketWithContext {
  ticket_id: string;
  customer_phone: string;
  created_at: string;
  channel: string;
  message: string;
  status: string;
  open_ticket_count: number;
  has_multiple_open_tickets: boolean;
  is_delayed_shipment: boolean;
  latest_order: OrderRecord | null;
  suggested_reply: string;
  saved_reply: string | null;
  updated_at: string | null;
}

export interface DashboardStats {
  total_orders: number;
  open_tickets: number;
  delayed_shipments: number;
  multi_ticket_customers: number;
}

export interface TicketsDashboardResponse {
  stats: DashboardStats;
  tickets: TicketWithContext[];
}

export interface TicketReplyUpdateResponse {
  ticket_id: string;
  status: string;
  saved_reply: string;
  updated_at: string;
}

export interface OptimizedAnswerResponse {
  question: string;
  answer: string;
  strategy_used: string;
  retrieval_mode: string;
  model_used: string;
  retrieved_kb_ids: string[];
  cache_hit: boolean;
  latency_ms: number;
  token_usage: TokenUsage;
}

export interface BaselineAnswerResponse {
  question: string;
  answer: string;
  model: string;
  kb_document_count: number;
  latency_ms: number;
  token_usage: TokenUsage;
}

export type GroqAuthStatus =
  | "not_checked"
  | "connected"
  | "auth_failed"
  | "unavailable";

export interface ConsoleSettings {
  workspaceName: string;
  supportEmail: string;
  autoRefreshHealth: boolean;
  soundAlerts: boolean;
  delayedShipmentAlerts: boolean;
  multiTicketAlerts: boolean;
  compactTables: boolean;
  reduceMotion: boolean;
  brandAccent: "#B77945" | "#3B2923" | "#26845B";
}

export type ChatMode = "assistant" | "baseline";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  timestamp: string;
  model?: string;
  strategy?: string;
  retrievalMode?: string;
  kbSources?: string[];
  tokenUsage?: TokenUsage;
  latencyMs?: number;
}

export interface ConversationThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface EvalCaseDefinition {
  id: string;
  category: string;
  question: string;
  expectedSummary: string;
  kbSources: string[];
}

export interface ModelEvalSummary {
  completed: boolean;
  model_label: string;
  total_questions: number;
  avg_input_tokens: number;
  avg_output_tokens: number;
  est_cost_per_1000_inr: number | null;
  avg_latency_s: number;
  good_answers: number | null;
}

export interface EvaluationQuestionResult {
  id: string;
  category: string;
  question: string;
  expected_summary: string;
  kb_sources: string[];
  baseline_answer: string | null;
  baseline_input_tokens: number | null;
  baseline_output_tokens: number | null;
  baseline_latency_s: number | null;
  baseline_good: boolean | null;
  optimized_answer: string | null;
  optimized_input_tokens: number | null;
  optimized_output_tokens: number | null;
  optimized_latency_s: number | null;
  optimized_strategy: string | null;
  optimized_model: string | null;
  optimized_retrieval_mode: string | null;
  optimized_good: boolean | null;
}

export interface EvaluationDashboardResponse {
  baseline_completed: boolean;
  optimized_completed: boolean;
  pricing_as_of_date: string | null;
  exchange_rate_as_of_date: string | null;
  usd_to_inr_rate: number | null;
  cost_formula: string;
  baseline_summary: ModelEvalSummary;
  optimized_summary: ModelEvalSummary;
  token_reduction_pct: number | null;
  cost_reduction_pct: number | null;
  questions: EvaluationQuestionResult[];
}
