export interface HealthResponse {
  status: "ok";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}

export type ConnectionState = "loading" | "connected" | "disconnected";
