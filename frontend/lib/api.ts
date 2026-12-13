import type {
  BaselineAnswerResponse,
  EvaluationDashboardResponse,
  OptimizedAnswerResponse,
  OrderSearchResponse,
  TicketReplyUpdateResponse,
  TicketsDashboardResponse,
} from "@/types/cx";
import type { HealthResponse } from "@/types/health";

const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000";

export class ApiRequestError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ApiRequestError";
    this.statusCode = statusCode;
  }
}

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  const baseUrl =
    configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  return baseUrl.replace(/\/+$/, "");
}

async function parseErrorDetail(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "detail" in body &&
      typeof (body as { detail: unknown }).detail === "string"
    ) {
      return (body as { detail: string }).detail;
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return `Request failed with HTTP ${response.status}`;
}

export async function fetchHealthStatus(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  const url = `${getApiBaseUrl()}/api/v1/health`;
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new ApiRequestError(
      `Health check failed with HTTP ${response.status}`,
      response.status,
    );
  }

  const data: unknown = await response.json();
  if (
    typeof data !== "object" ||
    data === null ||
    !("status" in data) ||
    (data as { status: unknown }).status !== "ok"
  ) {
    throw new ApiRequestError(
      "Unexpected response format from backend health endpoint",
      500,
    );
  }

  return data as HealthResponse;
}

export async function searchOrders(
  query: string,
  signal?: AbortSignal,
): Promise<OrderSearchResponse> {
  const url = `${getApiBaseUrl()}/api/v1/orders/search?q=${encodeURIComponent(query)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new ApiRequestError(
      await parseErrorDetail(response),
      response.status,
    );
  }
  return (await response.json()) as OrderSearchResponse;
}

export async function fetchTickets(
  status: "open" | "closed" | "all" = "open",
  signal?: AbortSignal,
): Promise<TicketsDashboardResponse> {
  const url = `${getApiBaseUrl()}/api/v1/tickets?status=${encodeURIComponent(status)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new ApiRequestError(
      await parseErrorDetail(response),
      response.status,
    );
  }
  return (await response.json()) as TicketsDashboardResponse;
}

export async function saveTicketReply(
  ticketId: string,
  replyText: string,
  status?: "open" | "closed",
): Promise<TicketReplyUpdateResponse> {
  const url = `${getApiBaseUrl()}/api/v1/tickets/${encodeURIComponent(ticketId)}/reply`;
  const response = await fetch(url, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      reply_text: replyText,
      ...(status ? { status } : {}),
    }),
  });

  if (!response.ok) {
    throw new ApiRequestError(
      await parseErrorDetail(response),
      response.status,
    );
  }
  return (await response.json()) as TicketReplyUpdateResponse;
}

export async function askBrewBuddy(
  question: string,
): Promise<OptimizedAnswerResponse> {
  const url = `${getApiBaseUrl()}/api/v1/assistant/ask`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ question }),
  });

  if (!response.ok) {
    throw new ApiRequestError(
      await parseErrorDetail(response),
      response.status,
    );
  }
  return (await response.json()) as OptimizedAnswerResponse;
}

export async function askBaseline(
  question: string,
): Promise<BaselineAnswerResponse> {
  const url = `${getApiBaseUrl()}/api/v1/baseline/ask`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ question }),
  });

  if (!response.ok) {
    throw new ApiRequestError(
      await parseErrorDetail(response),
      response.status,
    );
  }
  return (await response.json()) as BaselineAnswerResponse;
}

export async function fetchEvaluationDashboard(
  signal?: AbortSignal,
): Promise<EvaluationDashboardResponse> {
  const url = `${getApiBaseUrl()}/api/v1/evaluation`;
  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new ApiRequestError(
      await parseErrorDetail(response),
      response.status,
    );
  }
  return (await response.json()) as EvaluationDashboardResponse;
}
