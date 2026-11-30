"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  Terminal,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type {
  ApiLogEntry,
  SessionItem,
  SessionStatus,
} from "@/types/session";

const NEXT_STATUS: Record<SessionStatus, SessionStatus> = {
  ready: "live",
  live: "ended",
  ended: "ready",
};

const STATUS_STYLE: Record<
  SessionStatus,
  { label: string; variant: "secondary" | "default" | "outline" }
> = {
  ready: { label: "Ready", variant: "secondary" },
  live: { label: "Live", variant: "default" },
  ended: { label: "Ended", variant: "outline" },
};

interface TimedResponse<T> {
  ok: boolean;
  status: number;
  durationMs: number;
  data: T;
}

async function timedJsonRequest<T>(
  path: string,
  init?: RequestInit
): Promise<TimedResponse<T>> {
  const start = performance.now();
  const res = await fetch(path, init);
  const data = (await res.json()) as T;
  const durationMs = Math.round(performance.now() - start);
  return { ok: res.ok, status: res.status, durationMs, data };
}

function createLogEntry(entry: Omit<ApiLogEntry, "id" | "timestamp">): ApiLogEntry {
  return {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toLocaleTimeString(),
  };
}

interface SessionsListPayload {
  configured?: boolean;
  sessions?: SessionItem[];
  error?: string;
}

interface SingleSessionPayload {
  session?: SessionItem;
  error?: string;
}

export function SessionConsole() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [channelName, setChannelName] = useState("");
  const [note, setNote] = useState("");

  const [logs, setLogs] = useState<ApiLogEntry[]>([]);
  const [showLogs, setShowLogs] = useState(true);

  const pushLog = useCallback((entry: Omit<ApiLogEntry, "id" | "timestamp">) => {
    setLogs((prev) => [createLogEntry(entry), ...prev.slice(0, 14)]);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const res = await timedJsonRequest<SessionsListPayload>("/api/sessions", {
          cache: "no-store",
        });
        if (!active) return;

        setConfigured(Boolean(res.data.configured));
        setSessions(Array.isArray(res.data.sessions) ? res.data.sessions : []);
        setError(res.ok ? null : (res.data.error ?? "Failed to load sessions."));

        pushLog({
          method: "GET",
          path: "/api/sessions",
          status: res.status,
          durationMs: res.durationMs,
          message: res.ok
            ? `Loaded ${res.data.sessions?.length ?? 0} sessions`
            : res.data.error,
        });
      } catch (err) {
        if (!active) return;
        const message =
          err instanceof Error ? err.message : "Network request failed";
        setError(message);
        pushLog({
          method: "GET",
          path: "/api/sessions",
          status: 0,
          durationMs: 0,
          message,
        });
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitial();
    return () => {
      active = false;
    };
  }, [pushLog]);

  async function handleRefresh() {
    setLoading(true);
    setError(null);
    try {
      const res = await timedJsonRequest<SessionsListPayload>("/api/sessions", {
        cache: "no-store",
      });
      setConfigured(Boolean(res.data.configured));
      setSessions(Array.isArray(res.data.sessions) ? res.data.sessions : []);
      if (!res.ok) {
        setError(res.data.error ?? "Failed to load sessions.");
      }

      pushLog({
        method: "GET",
        path: "/api/sessions",
        status: res.status,
        durationMs: res.durationMs,
        message: res.ok
          ? `Loaded ${res.data.sessions?.length ?? 0} sessions`
          : res.data.error,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Network request failed";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = channelName.trim();
    if (!trimmed) {
      setError("Please enter a channel name.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await timedJsonRequest<SingleSessionPayload>("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel_name: trimmed,
          note: note.trim(),
          status: "ready",
        }),
      });

      pushLog({
        method: "POST",
        path: "/api/sessions",
        status: res.status,
        durationMs: res.durationMs,
        message: res.ok ? `Created ${trimmed}` : res.data.error,
      });

      if (!res.ok || !res.data.session) {
        setError(res.data.error ?? "Failed to create session.");
        return;
      }

      const created = res.data.session;
      setSessions((prev) => [created, ...prev]);
      setChannelName("");
      setNote("");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Network request failed";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(item: SessionItem) {
    const nextStatus = NEXT_STATUS[item.status];
    setBusyId(item.id);
    setError(null);

    try {
      const res = await timedJsonRequest<SingleSessionPayload>(
        `/api/sessions/${item.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      pushLog({
        method: "PATCH",
        path: `/api/sessions/${item.id.slice(0, 8)}...`,
        status: res.status,
        durationMs: res.durationMs,
        message: res.ok ? `${item.status} -> ${nextStatus}` : res.data.error,
      });

      if (!res.ok || !res.data.session) {
        setError(res.data.error ?? "Failed to update status.");
        return;
      }

      const updated = res.data.session;
      setSessions((prev) =>
        prev.map((row) => (row.id === item.id ? updated : row))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network request failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: SessionItem) {
    setBusyId(item.id);
    setError(null);

    try {
      const res = await timedJsonRequest<{ deleted?: boolean; error?: string }>(
        `/api/sessions/${item.id}`,
        { method: "DELETE" }
      );

      pushLog({
        method: "DELETE",
        path: `/api/sessions/${item.id.slice(0, 8)}...`,
        status: res.status,
        durationMs: res.durationMs,
        message: res.ok ? `Deleted ${item.channel_name}` : res.data.error,
      });

      if (!res.ok) {
        setError(res.data.error ?? "Failed to delete session.");
        return;
      }

      setSessions((prev) => prev.filter((row) => row.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network request failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10 sm:px-6">
      {/* Header */}
      <header className="flex flex-col gap-3 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-[11px]">
              Next.js 16 · TS · shadcn/ui · Supabase · Vercel
            </Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            DX Session Console
          </h1>
          <p className="text-sm text-muted-foreground">
            Minimal full-stack starter: Client UI → Next.js Server Route →
            Supabase Postgres.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={
              configured && !error
                ? "default"
                : error && configured
                  ? "destructive"
                  : "secondary"
            }
            className="gap-1.5 py-1"
          >
            {configured === null ? (
              <Loader2 className="size-3 animate-spin" />
            ) : configured && !error ? (
              <CheckCircle2 className="size-3" />
            ) : error && configured ? (
              <AlertCircle className="size-3" />
            ) : (
              <Database className="size-3" />
            )}
            {configured === null
              ? "Checking DB..."
              : configured && !error
                ? "Supabase Connected"
                : error && configured
                  ? "Supabase Error"
                  : "Supabase Not Configured"}
          </Badge>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleRefresh()}
            disabled={loading}
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </header>

      {/* Error / Setup Notice */}
      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-start gap-3 py-4 text-sm">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="space-y-1">
              <p className="font-medium text-destructive">{error}</p>
              {configured === false && (
                <p className="text-xs text-muted-foreground">
                  Run <code className="font-mono">supabase/schema.sql</code> in
                  Supabase SQL Editor, copy{" "}
                  <code className="font-mono">.env.example</code> to{" "}
                  <code className="font-mono">.env.local</code>, fill in your
                  keys, and restart <code className="font-mono">pnpm dev</code>.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Grid */}
      <div className="grid gap-6 md:grid-cols-5">
        {/* Create Session Form */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">New Session</CardTitle>
            <CardDescription>
              Creates a row via{" "}
              <code className="font-mono">POST /api/sessions</code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="channel-name"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Channel Name
                </label>
                <Input
                  id="channel-name"
                  placeholder="e.g. voice-agent-room-01"
                  value={channelName}
                  onChange={(e) => setChannelName(e.target.value)}
                  disabled={submitting}
                  maxLength={64}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="session-note"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Notes (optional)
                </label>
                <Textarea
                  id="session-note"
                  placeholder="Test scenario, SDK version, or latency notes..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={submitting}
                  rows={3}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={submitting || !channelName.trim()}
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                Create Session
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Session List */}
        <Card className="md:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">Recent Sessions</CardTitle>
              <CardDescription>
                Click status badge to cycle{" "}
                <span className="font-mono">ready → live → ended</span>
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono">
              {sessions.length} items
            </Badge>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Loading sessions...
              </div>
            ) : sessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
                <Activity className="size-5 opacity-50" />
                <p>No sessions yet.</p>
                <p className="text-xs">
                  Create your first session on the left to test the end-to-end
                  Supabase write path.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {sessions.map((item) => {
                  const isBusy = busyId === item.id;
                  const meta = STATUS_STYLE[item.status] ?? STATUS_STYLE.ready;

                  return (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/40"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-mono text-sm font-medium">
                            {item.channel_name}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(item)}
                            disabled={isBusy}
                            className="cursor-pointer disabled:opacity-50"
                            title="Click to cycle status"
                          >
                            <Badge variant={meta.variant}>{meta.label}</Badge>
                          </button>
                        </div>
                        {item.note && (
                          <p className="text-xs text-muted-foreground">
                            {item.note}
                          </p>
                        )}
                        <p className="font-mono text-[11px] text-muted-foreground/80">
                          {new Date(item.created_at).toLocaleString()}
                        </p>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => void handleDelete(item)}
                        disabled={isBusy}
                        aria-label={`Delete ${item.channel_name}`}
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5 text-muted-foreground" />
                        )}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* DX Request Inspector */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 py-3">
          <div className="flex items-center gap-2">
            <Terminal className="size-4 text-muted-foreground" />
            <CardTitle className="text-sm">DX Request Inspector</CardTitle>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowLogs((v) => !v)}
          >
            {showLogs ? "Hide" : "Show"} ({logs.length})
          </Button>
        </CardHeader>
        {showLogs && (
          <CardContent className="pt-0">
            {logs.length === 0 ? (
              <p className="font-mono text-xs text-muted-foreground">
                Waiting for API requests...
              </p>
            ) : (
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-md bg-muted/50 p-3 font-mono text-xs">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center gap-x-2 gap-y-0.5"
                  >
                    <span className="text-muted-foreground">
                      [{log.timestamp}]
                    </span>
                    <span className="font-semibold">{log.method}</span>
                    <span>{log.path}</span>
                    <span
                      className={
                        log.status >= 200 && log.status < 300
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-destructive"
                      }
                    >
                      {log.status}
                    </span>
                    <span className="text-muted-foreground">
                      {log.durationMs}ms
                    </span>
                    {log.message && (
                      <span className="truncate text-muted-foreground">
                        — {log.message}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
