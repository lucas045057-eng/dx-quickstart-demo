export type SessionStatus = "ready" | "live" | "ended";

export interface SessionItem {
  id: string;
  channel_name: string;
  note: string | null;
  status: SessionStatus;
  created_at: string;
}

export interface ApiLogEntry {
  id: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  status: number;
  durationMs: number;
  timestamp: string;
  message?: string;
}
